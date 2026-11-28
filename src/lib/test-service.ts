import { Prisma } from "@prisma/client";
import { z } from "zod";
import {
  type GroupBody,
  type OptionItem,
  type PassageParagraph,
  QUESTION_TYPES,
  type QuestionTypeValue,
  type SafePassageDTO,
  TEST_MODES,
  type TestDetailDTO,
  type TestSummaryDTO,
  type TestsListResponseDTO,
  type ValidationIssue,
} from "./ielts-types";
import { prisma } from "./prisma";
import type { NormalizedTestPayload } from "./test-import-validator";

export const listTestsQuerySchema = z.object({
  q: z.string().trim().optional().default(""),
  mode: z.enum(["ALL", ...TEST_MODES], {
    error: "Tham số mode chỉ chấp nhận ALL, SINGLE_PASSAGE hoặc FULL_TEST.",
  }),
  questionType: z.enum(["ALL", ...QUESTION_TYPES], {
    error: "Tham số questionType không thuộc danh sách dạng câu hỏi hợp lệ.",
  }),
  status: z.enum(["ALL", "NOT_STARTED", "COMPLETED"], {
    error: "Tham số status chỉ chấp nhận ALL, NOT_STARTED hoặc COMPLETED.",
  }),
  topic: z.string().trim().optional().default("ALL"),
});

export type ListTestsQuery = z.infer<typeof listTestsQuerySchema>;

export function parseListTestsSearchParams(
  searchParams: URLSearchParams,
):
  | { ok: true; query: ListTestsQuery }
  | { ok: false; errors: ValidationIssue[] } {
  const raw = {
    q: searchParams.get("q") ?? "",
    mode: searchParams.get("mode") ?? "ALL",
    questionType: searchParams.get("questionType") ?? "ALL",
    status: searchParams.get("status") ?? "ALL",
    topic: searchParams.get("topic") ?? "ALL",
  };

  const parsed = listTestsQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      errors: parsed.error.issues.map((issue) => ({
        path: issue.path.join(".") || "query",
        message: issue.message,
      })),
    };
  }
  return { ok: true, query: parsed.data };
}

function safeJsonParse<T>(jsonStr: string | null | undefined, fallback: T): T {
  if (!jsonStr) return fallback;
  try {
    return JSON.parse(jsonStr) as T;
  } catch {
    return fallback;
  }
}

export async function listTestsFromDb(
  query: ListTestsQuery,
): Promise<TestsListResponseDTO> {
  const allRecords = await prisma.test.findMany({
    orderBy: [{ isSeeded: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      source: true,
      topic: true,
      mode: true,
      durationSeconds: true,
      description: true,
      isSeeded: true,
      createdAt: true,
      passages: {
        orderBy: { passageNumber: "asc" },
        select: {
          passageNumber: true,
          title: true,
          subtitle: true,
          questionGroups: {
            orderBy: { orderIndex: "asc" },
            select: {
              questionType: true,
              startQuestion: true,
              endQuestion: true,
            },
          },
        },
      },
      attempts: {
        where: { status: "COMPLETED" },
        select: {
          mode: true,
          passageNumber: true,
          score: true,
          totalQuestions: true,
          accuracyPercent: true,
          bandScore: true,
          isEstimatedBand: true,
          submittedAt: true,
          startedAt: true,
        },
      },
    },
  });

  const compareBestAttempts = (
    a: (typeof allRecords)[number]["attempts"][number],
    b: (typeof allRecords)[number]["attempts"][number],
  ): number => {
    const aBand = typeof a.bandScore === "number" && Number.isFinite(a.bandScore) ? a.bandScore : -1;
    const bBand = typeof b.bandScore === "number" && Number.isFinite(b.bandScore) ? b.bandScore : -1;
    if (bBand !== aBand) return bBand - aBand;

    const aAcc = Number.isFinite(a.accuracyPercent) ? a.accuracyPercent : -1;
    const bAcc = Number.isFinite(b.accuracyPercent) ? b.accuracyPercent : -1;
    if (bAcc !== aAcc) return bAcc - aAcc;

    const aScore = typeof a.score === "number" && Number.isFinite(a.score) ? a.score : -1;
    const bScore = typeof b.score === "number" && Number.isFinite(b.score) ? b.score : -1;
    if (bScore !== aScore) return bScore - aScore;

    const aMs = (a.submittedAt ?? a.startedAt).getTime();
    const bMs = (b.submittedAt ?? b.startedAt).getTime();
    return bMs - aMs;
  };

  const topicsSet = new Set<string>();
  const allMapped: TestSummaryDTO[] = allRecords.map((record) => {
    topicsSet.add(record.topic);
    const testQuestionTypes = new Set<QuestionTypeValue>();
    let totalQuestions = 0;

    const passages = record.passages.map((p) => {
      const pTypes = new Set<QuestionTypeValue>();
      let minQ = Number.POSITIVE_INFINITY;
      let maxQ = 0;
      let pCount = 0;

      for (const g of p.questionGroups) {
        const qt = g.questionType as QuestionTypeValue;
        pTypes.add(qt);
        testQuestionTypes.add(qt);
        const count = Math.max(0, g.endQuestion - g.startQuestion + 1);
        pCount += count;
        minQ = Math.min(minQ, g.startQuestion);
        maxQ = Math.max(maxQ, g.endQuestion);
      }

      totalQuestions += pCount;
      return {
        passageNumber: p.passageNumber,
        title: p.title,
        subtitle: p.subtitle,
        questionCount: pCount,
        startQuestion: Number.isFinite(minQ) ? minQ : 0,
        endQuestion: maxQ,
        questionTypes: Array.from(pTypes),
      };
    });

    const completedAttempts = record.attempts;
    const completedAttemptsCount = completedAttempts.length;
    const completionStatus =
      completedAttemptsCount > 0 ? "COMPLETED" : "NOT_STARTED";

    const officialFullAttempts =
      record.mode === "FULL_TEST"
        ? completedAttempts.filter(
            (att) => att.mode === "FULL_TEST" && !att.isEstimatedBand,
          )
        : [];
    const candidatePool =
      officialFullAttempts.length > 0 ? officialFullAttempts : completedAttempts;

    let bestAttempt: (typeof completedAttempts)[number] | null = null;
    for (const att of candidatePool) {
      if (!bestAttempt || compareBestAttempts(att, bestAttempt) < 0) {
        bestAttempt = att;
      }
    }

    const bestScore =
      bestAttempt &&
      typeof bestAttempt.score === "number" &&
      Number.isFinite(bestAttempt.score)
        ? bestAttempt.score
        : null;
    const bestScoreTotalQuestions =
      bestAttempt &&
      typeof bestAttempt.totalQuestions === "number" &&
      Number.isFinite(bestAttempt.totalQuestions) &&
      bestAttempt.totalQuestions > 0
        ? bestAttempt.totalQuestions
        : null;
    const bestAccuracyPercent =
      bestAttempt && Number.isFinite(bestAttempt.accuracyPercent)
        ? bestAttempt.accuracyPercent
        : null;
    const bestBandScore =
      bestAttempt &&
      typeof bestAttempt.bandScore === "number" &&
      Number.isFinite(bestAttempt.bandScore)
        ? bestAttempt.bandScore
        : null;
    const bestBandIsEstimated = bestAttempt
      ? Boolean(bestAttempt.isEstimatedBand)
      : false;
    const bestAttemptPassageNumber = bestAttempt
      ? (bestAttempt.passageNumber ?? null)
      : null;

    return {
      id: record.id,
      slug: record.slug,
      title: record.title,
      source: record.source,
      topic: record.topic,
      mode: record.mode,
      durationSeconds: record.durationSeconds,
      description: record.description,
      isSeeded: record.isSeeded,
      totalQuestions,
      passageCount: passages.length,
      questionTypes: Array.from(testQuestionTypes),
      completionStatus,
      completedAttemptsCount,
      bestScore,
      bestScoreTotalQuestions,
      bestAccuracyPercent,
      bestBandScore,
      bestBandIsEstimated,
      bestAttemptPassageNumber,
      createdAt: record.createdAt.toISOString(),
      passages,
    };
  });

  const stats = {
    totalTests: allMapped.length,
    fullTestCount: allMapped.filter((t) => t.mode === "FULL_TEST").length,
    singlePassageCount: allMapped.filter((t) => t.mode === "SINGLE_PASSAGE")
      .length,
    completedTestsCount: allMapped.filter(
      (t) => t.completionStatus === "COMPLETED",
    ).length,
  };

  const searchLower = query.q.toLowerCase();
  const filtered = allMapped.filter((item) => {
    if (query.mode !== "ALL" && item.mode !== query.mode) {
      return false;
    }
    if (
      query.questionType !== "ALL" &&
      !item.questionTypes.includes(query.questionType)
    ) {
      return false;
    }
    if (query.status !== "ALL" && item.completionStatus !== query.status) {
      return false;
    }
    if (
      query.topic &&
      query.topic !== "ALL" &&
      item.topic.toLowerCase() !== query.topic.toLowerCase()
    ) {
      return false;
    }
    if (searchLower) {
      const haystack = `${item.title} ${item.source} ${item.topic}`.toLowerCase();
      if (!haystack.includes(searchLower)) {
        return false;
      }
    }
    return true;
  });

  return {
    tests: filtered,
    topics: Array.from(topicsSet).sort((a, b) => a.localeCompare(b)),
    stats,
  };
}

export async function getTestDetailBySlug(
  slug: string,
): Promise<TestDetailDTO | null> {
  const test = await prisma.test.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      source: true,
      topic: true,
      mode: true,
      durationSeconds: true,
      description: true,
      isSeeded: true,
      passages: {
        orderBy: { passageNumber: "asc" },
        select: {
          id: true,
          passageNumber: true,
          title: true,
          subtitle: true,
          paragraphsJson: true,
          questionGroups: {
            orderBy: { orderIndex: "asc" },
            select: {
              id: true,
              orderIndex: true,
              questionType: true,
              startQuestion: true,
              endQuestion: true,
              instruction: true,
              wordLimit: true,
              wordLimitLabel: true,
              sharedOptionsJson: true,
              groupBodyJson: true,
              multiSelectCount: true,
              questions: {
                orderBy: { questionNumber: "asc" },
                select: {
                  id: true,
                  questionNumber: true,
                  prompt: true,
                  optionsJson: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!test) return null;

  let totalQuestions = 0;
  const passages: SafePassageDTO[] = test.passages.map((p) => ({
    id: p.id,
    passageNumber: p.passageNumber,
    title: p.title,
    subtitle: p.subtitle,
    paragraphs: safeJsonParse<PassageParagraph[]>(p.paragraphsJson, []),
    questionGroups: p.questionGroups.map((g) => {
      totalQuestions += g.questions.length;
      return {
        id: g.id,
        orderIndex: g.orderIndex,
        questionType: g.questionType as QuestionTypeValue,
        startQuestion: g.startQuestion,
        endQuestion: g.endQuestion,
        instruction: g.instruction,
        wordLimit: g.wordLimit,
        wordLimitLabel: g.wordLimitLabel,
        sharedOptions: safeJsonParse<OptionItem[] | null>(
          g.sharedOptionsJson,
          null,
        ),
        groupBody: safeJsonParse<GroupBody | null>(g.groupBodyJson, null),
        multiSelectCount: g.multiSelectCount,
        questions: g.questions.map((q) => ({
          id: q.id,
          questionNumber: q.questionNumber,
          prompt: q.prompt,
          options: safeJsonParse<OptionItem[] | null>(q.optionsJson, null),
        })),
      };
    }),
  }));

  return {
    id: test.id,
    slug: test.slug,
    title: test.title,
    source: test.source,
    topic: test.topic,
    mode: test.mode,
    durationSeconds: test.durationSeconds,
    description: test.description,
    isSeeded: test.isSeeded,
    totalQuestions,
    passages,
  };
}

export async function checkSlugAvailability(slug: string): Promise<{
  slugConflict: boolean;
  suggestedSlug?: string;
}> {
  const existing = await prisma.test.findUnique({
    where: { slug },
    select: { id: true },
  });

  if (!existing) {
    return { slugConflict: false };
  }

  const allWithPrefix = await prisma.test.findMany({
    where: { slug: { startsWith: slug.slice(0, 60) } },
    select: { slug: true },
  });
  const used = new Set(allWithPrefix.map((t) => t.slug));

  let suffix = 2;
  while (suffix < 1000) {
    const suffixStr = `-${suffix}`;
    const baseClipped = slug
      .slice(0, Math.max(3, 80 - suffixStr.length))
      .replace(/-+$/g, "");
    const candidate = `${baseClipped}${suffixStr}`;
    if (!used.has(candidate)) {
      return { slugConflict: true, suggestedSlug: candidate };
    }
    suffix += 1;
  }

  return { slugConflict: true, suggestedSlug: `${slug.slice(0, 65)}-${Date.now()}` };
}

async function createNestedPassages(
  tx: Prisma.TransactionClient,
  testId: string,
  payload: NormalizedTestPayload,
): Promise<void> {
  for (const passage of payload.passages) {
    const createdPassage = await tx.passage.create({
      data: {
        testId,
        passageNumber: passage.passageNumber,
        title: passage.title,
        subtitle: passage.subtitle,
        paragraphsJson: JSON.stringify(passage.paragraphs),
      },
      select: { id: true },
    });

    for (const group of passage.questionGroups) {
      const createdGroup = await tx.questionGroup.create({
        data: {
          passageId: createdPassage.id,
          orderIndex: group.orderIndex,
          questionType: group.questionType,
          startQuestion: group.startQuestion,
          endQuestion: group.endQuestion,
          instruction: group.instruction,
          wordLimit: group.wordLimit,
          wordLimitLabel: group.wordLimitLabel,
          sharedOptionsJson: group.sharedOptions
            ? JSON.stringify(group.sharedOptions)
            : null,
          groupBodyJson: group.groupBody ? JSON.stringify(group.groupBody) : null,
          multiSelectCount: group.multiSelectCount,
        },
        select: { id: true },
      });

      if (group.questions.length > 0) {
        await tx.question.createMany({
          data: group.questions.map((q) => ({
            groupId: createdGroup.id,
            passageId: createdPassage.id,
            questionNumber: q.questionNumber,
            prompt: q.prompt,
            optionsJson: q.options ? JSON.stringify(q.options) : null,
            acceptedAnswersJson: JSON.stringify(q.acceptedAnswers),
            explanation: q.explanation,
            evidenceQuote: q.evidenceQuote,
            evidenceParagraphLabel: q.evidenceParagraphLabel,
          })),
        });
      }
    }
  }
}

export async function createImportedTest(
  payload: NormalizedTestPayload,
  options: { isSeeded?: boolean } = {},
): Promise<{ id: string; slug: string; title: string; mode: string; durationSeconds: number }> {
  return prisma.$transaction(async (tx) => {
    const created = await tx.test.create({
      data: {
        slug: payload.slug,
        title: payload.title,
        source: payload.source,
        topic: payload.topic,
        mode: payload.mode,
        durationSeconds: payload.durationSeconds,
        description: payload.description,
        isSeeded: options.isSeeded ?? false,
      },
      select: {
        id: true,
        slug: true,
        title: true,
        mode: true,
        durationSeconds: true,
      },
    });

    await createNestedPassages(tx, created.id, payload);
    return created;
  }, { maxWait: 15000, timeout: 60000 });
}

export async function upsertSeedTest(
  payload: NormalizedTestPayload,
): Promise<{ id: string; slug: string }> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.test.findUnique({
      where: { slug: payload.slug },
      select: { id: true, isSeeded: true },
    });

    if (existing) {
      if (!existing.isSeeded) {
        throw new Error(
          `Seed slug "${payload.slug}" đang thuộc về đề do người dùng nạp (isSeeded = false).`,
        );
      }

      await tx.passage.deleteMany({ where: { testId: existing.id } });
      await tx.test.update({
        where: { id: existing.id },
        data: {
          title: payload.title,
          source: payload.source,
          topic: payload.topic,
          mode: payload.mode,
          durationSeconds: payload.durationSeconds,
          description: payload.description,
          isSeeded: true,
        },
        select: { id: true },
      });

      await createNestedPassages(tx, existing.id, payload);
      return { id: existing.id, slug: payload.slug };
    }

    const created = await tx.test.create({
      data: {
        slug: payload.slug,
        title: payload.title,
        source: payload.source,
        topic: payload.topic,
        mode: payload.mode,
        durationSeconds: payload.durationSeconds,
        description: payload.description,
        isSeeded: true,
      },
      select: { id: true, slug: true },
    });

    await createNestedPassages(tx, created.id, payload);
    return created;
  }, { maxWait: 15000, timeout: 60000 });
}

export async function deleteNonSeededTestBySlug(slug: string): Promise<
  | { status: 200; deletedSlug: string }
  | { status: 403; error: string }
  | { status: 404; error: string }
> {
  const existing = await prisma.test.findUnique({
    where: { slug },
    select: { id: true, isSeeded: true },
  });

  if (!existing) {
    return { status: 404, error: `Không tìm thấy đề thi với slug "${slug}".` };
  }

  if (existing.isSeeded) {
    return {
      status: 403,
      error: "Không thể xóa đề mẫu mặc định của hệ thống.",
    };
  }

  await prisma.test.delete({ where: { id: existing.id } });
  return { status: 200, deletedSlug: slug };
}
