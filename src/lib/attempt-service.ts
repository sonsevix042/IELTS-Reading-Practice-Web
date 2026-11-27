import { z } from "zod";
import { getInitialDurationSeconds } from "./exam-timer";
import {
  gradeTestAttempt,
  type GradeablePassage,
} from "./grader";
import { HIGHLIGHT_COLORS } from "./highlight-engine";
import {
  TEST_MODES,
  type AttemptHighlightItem,
  type AttemptResultDTO,
  type GradedQuestionDetail,
  type GroupBody,
  type OptionItem,
  type PassageBreakdownItem,
  type PassageParagraph,
  type QuestionTypeBreakdownItem,
  type QuestionTypeValue,
  type ReviewPassageDTO,
  type ReviewQuestionDetail,
  type ReviewQuestionGroupDTO,
  type ReviewQuestionInfoDTO,
  type SubmitReasonValue,
  type TestModeValue,
  type ValidationIssue,
} from "./ielts-types";
import { prisma } from "./prisma";

const highlightItemSchema = z
  .object({
    id: z
      .string({ error: "highlight.id phải là chuỗi." })
      .trim()
      .min(1, "highlight.id không được rỗng.")
      .max(120, "highlight.id tối đa 120 ký tự."),
    passageNumber: z
      .number({ error: "highlight.passageNumber phải là số nguyên." })
      .int("highlight.passageNumber phải là số nguyên.")
      .positive("highlight.passageNumber phải >= 1."),
    paragraphIndex: z
      .number({ error: "highlight.paragraphIndex phải là số nguyên." })
      .int("highlight.paragraphIndex phải là số nguyên.")
      .min(0, "highlight.paragraphIndex phải >= 0."),
    startOffset: z
      .number({ error: "highlight.startOffset phải là số nguyên." })
      .int("highlight.startOffset phải là số nguyên.")
      .min(0, "highlight.startOffset phải >= 0."),
    endOffset: z
      .number({ error: "highlight.endOffset phải là số nguyên." })
      .int("highlight.endOffset phải là số nguyên.")
      .positive("highlight.endOffset phải > 0."),
    color: z.enum(HIGHLIGHT_COLORS, {
      error: "highlight.color chỉ chấp nhận yellow, mint hoặc rose.",
    }),
  })
  .refine((item) => item.endOffset > item.startOffset, {
    message: "highlight.endOffset phải lớn hơn highlight.startOffset.",
    path: ["endOffset"],
  });

const submitAttemptSchema = z.object({
  testSlug: z
    .string({ error: "testSlug phải là chuỗi." })
    .trim()
    .min(1, "testSlug không được để trống.")
    .max(120, "testSlug tối đa 120 ký tự."),
  mode: z
    .enum(TEST_MODES, {
      error: "mode chỉ chấp nhận SINGLE_PASSAGE hoặc FULL_TEST.",
    })
    .optional(),
  passageNumber: z
    .number({ error: "passageNumber phải là số nguyên." })
    .int("passageNumber phải là số nguyên.")
    .positive("passageNumber phải >= 1.")
    .nullable()
    .optional()
    .default(null),
  submitReason: z
    .enum(["manual", "expired", "MANUAL", "EXPIRED"], {
      error: "submitReason chỉ chấp nhận manual hoặc expired.",
    })
    .optional()
    .default("manual"),
  timeSpentSeconds: z
    .number({ error: "timeSpentSeconds phải là số nguyên." })
    .int("timeSpentSeconds phải là số nguyên.")
    .min(0, "timeSpentSeconds không được âm.")
    .max(86400, "timeSpentSeconds vượt quá giới hạn cho phép."),
  answers: z
    .record(
      z.string(),
      z
        .string({ error: "Mỗi giá trị câu trả lời phải là chuỗi." })
        .max(1000, "Mỗi câu trả lời không được vượt quá 1000 ký tự."),
    )
    .refine((obj) => Object.keys(obj).length <= 100, {
      message: "Số lượng câu trả lời gửi lên vượt quá giới hạn tối đa 100.",
    }),
  flaggedQuestions: z
    .array(
      z
        .number({ error: "Mỗi phần tử flaggedQuestions phải là số nguyên." })
        .int("Mỗi phần tử flaggedQuestions phải là số nguyên.")
        .positive("Số câu gắn cờ phải >= 1."),
    )
    .max(100, "Số lượng câu gắn cờ tối đa 100.")
    .optional()
    .default([]),
  highlights: z
    .array(highlightItemSchema)
    .max(500, "Số lượng highlight tối đa 500.")
    .optional()
    .default([]),
});

interface StoredGradedSnapshot {
  equivalentScore40?: number;
  questions?: GradedQuestionDetail[];
  passageBreakdown?: PassageBreakdownItem[];
  questionTypeBreakdown?: QuestionTypeBreakdownItem[];
}

interface DbReviewQuestionRow {
  id: string;
  questionNumber: number;
  prompt: string;
  optionsJson: string | null;
  acceptedAnswersJson: string;
  explanation: string;
  evidenceQuote: string;
  evidenceParagraphLabel: string | null;
}

interface DbReviewGroupRow {
  id: string;
  orderIndex: number;
  questionType: string;
  startQuestion: number;
  endQuestion: number;
  instruction: string;
  wordLimit: number | null;
  wordLimitLabel: string | null;
  sharedOptionsJson: string | null;
  groupBodyJson: string | null;
  multiSelectCount: number | null;
  questions: DbReviewQuestionRow[];
}

interface DbReviewPassageRow {
  id: string;
  passageNumber: number;
  title: string;
  subtitle: string | null;
  paragraphsJson: string;
  questionGroups: DbReviewGroupRow[];
}

function safeJsonParse<T>(jsonStr: string | null | undefined, fallback: T): T {
  if (!jsonStr) return fallback;
  try {
    const parsed: unknown = JSON.parse(jsonStr);
    return parsed === null || parsed === undefined ? fallback : (parsed as T);
  } catch {
    return fallback;
  }
}

function safeJsonArray<T>(jsonStr: string | null | undefined): T[] {
  const parsed = safeJsonParse<unknown>(jsonStr, []);
  return Array.isArray(parsed) ? (parsed as T[]) : [];
}

function safeJsonObject(
  jsonStr: string | null | undefined,
): Record<string, unknown> {
  const parsed = safeJsonParse<unknown>(jsonStr, {});
  return parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)
    ? (parsed as Record<string, unknown>)
    : {};
}

function sanitizeHighlightsForPassages(
  rawHighlights: unknown,
  paragraphLengthsByPassage: ReadonlyMap<number, readonly number[]>,
): AttemptHighlightItem[] {
  if (!Array.isArray(rawHighlights)) {
    return [];
  }
  const filtered: AttemptHighlightItem[] = [];
  const seenIds = new Set<string>();

  for (const item of rawHighlights) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Partial<AttemptHighlightItem>;
    if (
      typeof candidate.id !== "string" ||
      !candidate.id.trim() ||
      seenIds.has(candidate.id) ||
      typeof candidate.passageNumber !== "number" ||
      !Number.isInteger(candidate.passageNumber) ||
      typeof candidate.paragraphIndex !== "number" ||
      !Number.isInteger(candidate.paragraphIndex) ||
      candidate.paragraphIndex < 0 ||
      typeof candidate.startOffset !== "number" ||
      !Number.isFinite(candidate.startOffset) ||
      typeof candidate.endOffset !== "number" ||
      !Number.isFinite(candidate.endOffset) ||
      typeof candidate.color !== "string" ||
      !(HIGHLIGHT_COLORS as readonly string[]).includes(candidate.color)
    ) {
      continue;
    }

    const lengths = paragraphLengthsByPassage.get(candidate.passageNumber);
    if (!lengths || candidate.paragraphIndex >= lengths.length) {
      continue;
    }

    const paraLen = lengths[candidate.paragraphIndex];
    const startOffset = Math.max(
      0,
      Math.min(paraLen, Math.trunc(candidate.startOffset)),
    );
    const endOffset = Math.max(
      0,
      Math.min(paraLen, Math.trunc(candidate.endOffset)),
    );
    if (endOffset <= startOffset) {
      continue;
    }

    seenIds.add(candidate.id);
    filtered.push({
      id: candidate.id,
      passageNumber: candidate.passageNumber,
      paragraphIndex: candidate.paragraphIndex,
      startOffset,
      endOffset,
      color: candidate.color as AttemptHighlightItem["color"],
    });
  }

  return filtered;
}

function toGradeablePassages(
  visibleDbPassages: readonly DbReviewPassageRow[],
): {
  gradeablePassages: GradeablePassage[];
  paragraphLengthsByPassage: Map<number, number[]>;
  validQuestionNumbers: Set<number>;
} {
  const paragraphLengthsByPassage = new Map<number, number[]>();
  const validQuestionNumbers = new Set<number>();

  const gradeablePassages: GradeablePassage[] = visibleDbPassages.map((p) => {
    const paragraphs = safeJsonArray<PassageParagraph>(p.paragraphsJson);
    paragraphLengthsByPassage.set(
      p.passageNumber,
      paragraphs.map((para) =>
        typeof para.content === "string" ? para.content.length : 0,
      ),
    );

    return {
      passageNumber: p.passageNumber,
      title: p.title,
      questionGroups: p.questionGroups.map((g) => ({
        orderIndex: g.orderIndex,
        questionType: g.questionType as QuestionTypeValue,
        startQuestion: g.startQuestion,
        endQuestion: g.endQuestion,
        wordLimit: g.wordLimit,
        sharedOptions: safeJsonParse<OptionItem[] | null>(
          g.sharedOptionsJson,
          null,
        ),
        multiSelectCount: g.multiSelectCount,
        questions: g.questions.map((q) => {
          validQuestionNumbers.add(q.questionNumber);
          return {
            questionNumber: q.questionNumber,
            prompt: q.prompt,
            options: safeJsonParse<OptionItem[] | null>(q.optionsJson, null),
            acceptedAnswers: safeJsonArray<string>(q.acceptedAnswersJson),
          };
        }),
      })),
    };
  });

  return {
    gradeablePassages,
    paragraphLengthsByPassage,
    validQuestionNumbers,
  };
}

function buildReviewDataForAttempt(
  visibleDbPassages: readonly DbReviewPassageRow[],
  gradedQuestions: readonly GradedQuestionDetail[],
  rawHighlights: unknown,
  rawFlagged: unknown,
): {
  passages: ReviewPassageDTO[];
  questions: ReviewQuestionDetail[];
  highlights: AttemptHighlightItem[];
  flaggedQuestions: number[];
} {
  const paragraphLengthsByPassage = new Map<number, number[]>();
  const validQuestionNumbers = new Set<number>();
  const questionMetaByNumber = new Map<
    number,
    {
      prompt: string;
      instruction: string;
      options: OptionItem[] | null;
      sharedOptions: OptionItem[] | null;
      explanation: string;
      evidenceQuote: string;
      evidenceParagraphLabel: string | null;
    }
  >();

  const passages: ReviewPassageDTO[] = visibleDbPassages.map((p) => {
    const paragraphs = safeJsonArray<PassageParagraph>(p.paragraphsJson).map(
      (para) => ({
        ...(typeof para.label === "string" && para.label.trim()
          ? { label: para.label.trim() }
          : {}),
        content: typeof para.content === "string" ? para.content : "",
      }),
    );
    paragraphLengthsByPassage.set(
      p.passageNumber,
      paragraphs.map((para) => para.content.length),
    );

    const questionGroups: ReviewQuestionGroupDTO[] = p.questionGroups.map(
      (g) => {
        const sharedOptionsParsed = safeJsonParse<OptionItem[] | null>(
          g.sharedOptionsJson,
          null,
        );
        const sharedOptions = Array.isArray(sharedOptionsParsed)
          ? sharedOptionsParsed
          : null;
        const groupBodyParsed = safeJsonParse<GroupBody | null>(
          g.groupBodyJson,
          null,
        );
        const groupBody =
          groupBodyParsed && typeof groupBodyParsed === "object"
            ? groupBodyParsed
            : null;

        const questions: ReviewQuestionInfoDTO[] = g.questions.map((q) => {
          validQuestionNumbers.add(q.questionNumber);
          const optionsParsed = safeJsonParse<OptionItem[] | null>(
            q.optionsJson,
            null,
          );
          const options = Array.isArray(optionsParsed) ? optionsParsed : null;
          const acceptedAnswers = safeJsonArray<string>(q.acceptedAnswersJson);

          questionMetaByNumber.set(q.questionNumber, {
            prompt: q.prompt,
            instruction: g.instruction,
            options,
            sharedOptions,
            explanation: q.explanation,
            evidenceQuote: q.evidenceQuote,
            evidenceParagraphLabel: q.evidenceParagraphLabel ?? null,
          });

          return {
            id: q.id,
            questionNumber: q.questionNumber,
            prompt: q.prompt,
            options,
            acceptedAnswers,
            explanation: q.explanation,
            evidenceQuote: q.evidenceQuote,
            evidenceParagraphLabel: q.evidenceParagraphLabel ?? null,
          };
        });

        return {
          id: g.id,
          orderIndex: g.orderIndex,
          questionType: g.questionType as QuestionTypeValue,
          startQuestion: g.startQuestion,
          endQuestion: g.endQuestion,
          instruction: g.instruction,
          wordLimit: g.wordLimit,
          wordLimitLabel: g.wordLimitLabel,
          sharedOptions,
          groupBody,
          multiSelectCount: g.multiSelectCount,
          questions,
        };
      },
    );

    return {
      id: p.id,
      passageNumber: p.passageNumber,
      title: p.title,
      subtitle: p.subtitle,
      paragraphs,
      questionGroups,
    };
  });

  const flaggedSet = new Set<number>();
  if (Array.isArray(rawFlagged)) {
    for (const item of rawFlagged) {
      if (
        typeof item === "number" &&
        Number.isInteger(item) &&
        validQuestionNumbers.has(item)
      ) {
        flaggedSet.add(item);
      }
    }
  }
  const flaggedQuestions = Array.from(flaggedSet).sort((a, b) => a - b);

  const highlights = sanitizeHighlightsForPassages(
    rawHighlights,
    paragraphLengthsByPassage,
  );

  const questions: ReviewQuestionDetail[] = gradedQuestions.map((detail) => {
    const meta = questionMetaByNumber.get(detail.questionNumber);
    return {
      ...detail,
      isFlagged: detail.isFlagged || flaggedSet.has(detail.questionNumber),
      prompt: meta?.prompt ?? `Câu hỏi ${detail.questionNumber}`,
      instruction: meta?.instruction ?? "",
      options: meta?.options ?? null,
      sharedOptions: meta?.sharedOptions ?? null,
      explanation: meta?.explanation ?? "",
      evidenceQuote: meta?.evidenceQuote ?? "",
      evidenceParagraphLabel: meta?.evidenceParagraphLabel ?? null,
    };
  });

  return {
    passages,
    questions,
    highlights,
    flaggedQuestions,
  };
}

export function formatSubmittedAtVi(date: Date): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

function formatZodIssues(issues: z.ZodIssue[]): ValidationIssue[] {
  return issues.map((issue) => ({
    path: issue.path.join(".") || "root",
    message: issue.message,
  }));
}

function normalizeSubmitReason(
  raw: "manual" | "expired" | "MANUAL" | "EXPIRED",
): SubmitReasonValue {
  return raw.toUpperCase() === "EXPIRED" ? "EXPIRED" : "MANUAL";
}

export type CreateAttemptOutcome =
  | { ok: true; attemptId: string; result: AttemptResultDTO }
  | {
      ok: false;
      status: 400 | 404;
      error: string;
      errors?: ValidationIssue[];
    };

export async function createAndGradeAttempt(
  rawBody: unknown,
): Promise<CreateAttemptOutcome> {
  if (
    rawBody === null ||
    typeof rawBody !== "object" ||
    Array.isArray(rawBody)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Dữ liệu nộp bài phải là một JSON object hợp lệ.",
      errors: [
        {
          path: "root",
          message: "Dữ liệu gốc phải là JSON object (không chấp nhận mảng, null hoặc giá trị đơn).",
        },
      ],
    };
  }

  const parsed = submitAttemptSchema.safeParse(rawBody);
  if (!parsed.success) {
    const errors = formatZodIssues(parsed.error.issues);
    return {
      ok: false,
      status: 400,
      error: errors[0]?.message ?? "Dữ liệu nộp bài không hợp lệ.",
      errors,
    };
  }

  const payload = parsed.data;
  const test = await prisma.test.findUnique({
    where: { slug: payload.testSlug },
    include: {
      passages: {
        orderBy: { passageNumber: "asc" },
        include: {
          questionGroups: {
            orderBy: { orderIndex: "asc" },
            include: {
              questions: {
                orderBy: { questionNumber: "asc" },
              },
            },
          },
        },
      },
    },
  });

  if (!test) {
    return {
      ok: false,
      status: 404,
      error: `Không tìm thấy đề thi với slug "${payload.testSlug}".`,
    };
  }

  let attemptMode: TestModeValue;
  let storedPassageNumber: number | null;
  let visibleDbPassages = test.passages;

  if (test.mode === "SINGLE_PASSAGE") {
    if (payload.mode === "FULL_TEST") {
      return {
        ok: false,
        status: 400,
        error: "Đề Passage lẻ không thể nộp dưới chế độ FULL_TEST.",
        errors: [
          {
            path: "mode",
            message: "Đề Passage lẻ chỉ hỗ trợ chế độ SINGLE_PASSAGE.",
          },
        ],
      };
    }

    if (payload.passageNumber !== null && payload.passageNumber !== 1) {
      return {
        ok: false,
        status: 400,
        error: `Đề Passage lẻ chỉ có 1 bài đọc (không hỗ trợ passageNumber = ${payload.passageNumber}).`,
        errors: [
          {
            path: "passageNumber",
            message: "Đề Passage lẻ chỉ chấp nhận passageNumber là null hoặc 1.",
          },
        ],
      };
    }

    attemptMode = "SINGLE_PASSAGE";
    storedPassageNumber = null;
    visibleDbPassages = test.passages;
  } else {
    if (payload.passageNumber !== null) {
      if (payload.mode === "FULL_TEST") {
        return {
          ok: false,
          status: 400,
          error: "Chế độ FULL_TEST không thể đi kèm passageNumber cụ thể.",
          errors: [
            {
              path: "passageNumber",
              message: "Khi nộp FULL_TEST, passageNumber bắt buộc phải là null.",
            },
          ],
        };
      }

      const targetPassage = test.passages.find(
        (p) => p.passageNumber === payload.passageNumber,
      );
      if (!targetPassage) {
        return {
          ok: false,
          status: 400,
          error: `Passage số ${payload.passageNumber} không tồn tại trong đề "${test.slug}".`,
          errors: [
            {
              path: "passageNumber",
              message: `passageNumber phải nằm trong khoảng 1..${test.passages.length}.`,
            },
          ],
        };
      }

      attemptMode = "SINGLE_PASSAGE";
      storedPassageNumber = payload.passageNumber;
      visibleDbPassages = [targetPassage];
    } else {
      if (payload.mode === "SINGLE_PASSAGE") {
        return {
          ok: false,
          status: 400,
          error: "Chế độ SINGLE_PASSAGE trên đề Full Test bắt buộc phải chọn passageNumber hợp lệ.",
          errors: [
            {
              path: "passageNumber",
              message: `Cần cung cấp passageNumber trong 1..${test.passages.length} cho chế độ SINGLE_PASSAGE.`,
            },
          ],
        };
      }

      attemptMode = "FULL_TEST";
      storedPassageNumber = null;
      visibleDbPassages = test.passages;
    }
  }

  const {
    gradeablePassages,
    paragraphLengthsByPassage,
    validQuestionNumbers,
  } = toGradeablePassages(visibleDbPassages);

  const scopedAnswers: Record<string, string> = {};
  for (const qNum of validQuestionNumbers) {
    const rawVal = payload.answers[String(qNum)];
    if (typeof rawVal === "string" && rawVal.trim().length > 0) {
      scopedAnswers[String(qNum)] = rawVal;
    }
  }

  const flaggedSet = new Set<number>();
  for (const qNum of payload.flaggedQuestions) {
    if (validQuestionNumbers.has(qNum)) {
      flaggedSet.add(qNum);
    }
  }
  const filteredFlagged = Array.from(flaggedSet).sort((a, b) => a - b);

  const filteredHighlights = sanitizeHighlightsForPassages(
    payload.highlights,
    paragraphLengthsByPassage,
  );

  const effectiveDurationSeconds = getInitialDurationSeconds(
    test.durationSeconds,
    test.mode as TestModeValue,
    storedPassageNumber,
  );
  const clampedTimeSpent = Math.max(
    0,
    Math.min(effectiveDurationSeconds, payload.timeSpentSeconds),
  );
  const submitReason = normalizeSubmitReason(payload.submitReason);

  const graded = gradeTestAttempt({
    attemptMode,
    passageNumber: storedPassageNumber,
    visiblePassages: gradeablePassages,
    answers: scopedAnswers,
    flaggedQuestions: filteredFlagged,
  });

  const submittedAt = new Date();
  const startedAt = new Date(submittedAt.getTime() - clampedTimeSpent * 1000);

  const snapshot: StoredGradedSnapshot = {
    equivalentScore40: graded.equivalentScore40,
    questions: graded.questions,
    passageBreakdown: graded.passageBreakdown,
    questionTypeBreakdown: graded.questionTypeBreakdown,
  };

  const created = await prisma.attempt.create({
    data: {
      testId: test.id,
      mode: attemptMode,
      passageNumber: storedPassageNumber,
      status: "COMPLETED",
      submitReason,
      score: graded.score,
      totalQuestions: graded.totalQuestions,
      accuracyPercent: graded.accuracyPercent,
      bandScore: graded.bandScore,
      isEstimatedBand: graded.isEstimatedBand,
      timeSpentSeconds: clampedTimeSpent,
      answersJson: JSON.stringify(scopedAnswers),
      flaggedJson: JSON.stringify(filteredFlagged),
      highlightsJson: JSON.stringify(filteredHighlights),
      gradedDetailsJson: JSON.stringify(snapshot),
      startedAt,
      submittedAt,
    },
    select: {
      id: true,
    },
  });

  const reviewData = buildReviewDataForAttempt(
    visibleDbPassages,
    graded.questions,
    filteredHighlights,
    filteredFlagged,
  );

  const result: AttemptResultDTO = {
    attemptId: created.id,
    testId: test.id,
    testSlug: test.slug,
    testTitle: test.title,
    testSource: test.source,
    testTopic: test.topic,
    testMode: test.mode as TestModeValue,
    attemptMode,
    passageNumber: storedPassageNumber,
    durationSeconds: test.durationSeconds,
    effectiveDurationSeconds,
    submitReason,
    timeSpentSeconds: clampedTimeSpent,
    submittedAt: submittedAt.toISOString(),
    submittedAtFormatted: formatSubmittedAtVi(submittedAt),
    score: graded.score,
    totalQuestions: graded.totalQuestions,
    correctCount: graded.correctCount,
    incorrectCount: graded.incorrectCount,
    unansweredCount: graded.unansweredCount,
    flaggedCount: graded.flaggedCount,
    accuracyPercent: graded.accuracyPercent,
    bandScore: graded.bandScore,
    isEstimatedBand: graded.isEstimatedBand,
    equivalentScore40: graded.equivalentScore40,
    questions: reviewData.questions,
    passages: reviewData.passages,
    passageBreakdown: graded.passageBreakdown,
    questionTypeBreakdown: graded.questionTypeBreakdown,
    flaggedQuestions: reviewData.flaggedQuestions,
    highlights: reviewData.highlights,
  };

  return {
    ok: true,
    attemptId: created.id,
    result,
  };
}

export async function getAttemptResultById(
  attemptId: string,
): Promise<AttemptResultDTO | null> {
  const cleanId = attemptId.trim();
  if (!cleanId) return null;

  const record = await prisma.attempt.findUnique({
    where: { id: cleanId },
    include: {
      test: {
        select: {
          id: true,
          slug: true,
          title: true,
          source: true,
          topic: true,
          mode: true,
          durationSeconds: true,
          passages: {
            orderBy: { passageNumber: "asc" },
            include: {
              questionGroups: {
                orderBy: { orderIndex: "asc" },
                include: {
                  questions: {
                    orderBy: { questionNumber: "asc" },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!record || record.status !== "COMPLETED") {
    return null;
  }

  const visibleDbPassages =
    record.passageNumber !== null
      ? record.test.passages.filter(
          (p) => p.passageNumber === record.passageNumber,
        )
      : record.test.passages;

  const snapshot = safeJsonObject(
    record.gradedDetailsJson,
  ) as StoredGradedSnapshot;
  const rawQuestions = Array.isArray(snapshot.questions)
    ? snapshot.questions
    : [];
  const rawFlagged = safeJsonArray<number>(record.flaggedJson);
  const rawHighlights = safeJsonArray<AttemptHighlightItem>(
    record.highlightsJson,
  );

  // Fallback chấm lại nếu bản ghi cũ/tối thiểu chưa lưu snapshot.questions
  let gradedQuestions: GradedQuestionDetail[] = rawQuestions;
  let passageBreakdown: PassageBreakdownItem[] = Array.isArray(
    snapshot.passageBreakdown,
  )
    ? snapshot.passageBreakdown
    : [];
  let questionTypeBreakdown: QuestionTypeBreakdownItem[] = Array.isArray(
    snapshot.questionTypeBreakdown,
  )
    ? snapshot.questionTypeBreakdown
    : [];
  let equivalentScore40 =
    typeof snapshot.equivalentScore40 === "number"
      ? snapshot.equivalentScore40
      : null;

  if (gradedQuestions.length === 0 && visibleDbPassages.length > 0) {
    const rawAnswersObj = safeJsonObject(record.answersJson);
    const answersRecord: Record<string, string> = {};
    for (const [k, v] of Object.entries(rawAnswersObj)) {
      if (typeof v === "string") {
        answersRecord[k] = v;
      }
    }
    const { gradeablePassages } = toGradeablePassages(visibleDbPassages);
    const fallbackGraded = gradeTestAttempt({
      attemptMode: record.mode as TestModeValue,
      passageNumber: record.passageNumber,
      visiblePassages: gradeablePassages,
      answers: answersRecord,
      flaggedQuestions: rawFlagged.filter(
        (n): n is number => typeof n === "number" && Number.isInteger(n),
      ),
    });
    gradedQuestions = fallbackGraded.questions;
    if (passageBreakdown.length === 0) {
      passageBreakdown = fallbackGraded.passageBreakdown;
    }
    if (questionTypeBreakdown.length === 0) {
      questionTypeBreakdown = fallbackGraded.questionTypeBreakdown;
    }
    if (equivalentScore40 === null) {
      equivalentScore40 = fallbackGraded.equivalentScore40;
    }
  }

  const reviewData = buildReviewDataForAttempt(
    visibleDbPassages,
    gradedQuestions,
    rawHighlights,
    rawFlagged,
  );

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  for (const q of reviewData.questions) {
    if (q.status === "CORRECT") correctCount += 1;
    else if (q.status === "INCORRECT") incorrectCount += 1;
    else unansweredCount += 1;
  }

  const score = record.score ?? correctCount;
  const effectiveDurationSeconds = getInitialDurationSeconds(
    record.test.durationSeconds,
    record.test.mode as TestModeValue,
    record.passageNumber,
  );
  const submittedDate = record.submittedAt ?? record.startedAt;

  return {
    attemptId: record.id,
    testId: record.test.id,
    testSlug: record.test.slug,
    testTitle: record.test.title,
    testSource: record.test.source,
    testTopic: record.test.topic,
    testMode: record.test.mode as TestModeValue,
    attemptMode: record.mode as TestModeValue,
    passageNumber: record.passageNumber,
    durationSeconds: record.test.durationSeconds,
    effectiveDurationSeconds,
    submitReason: record.submitReason as SubmitReasonValue,
    timeSpentSeconds: record.timeSpentSeconds,
    submittedAt: submittedDate.toISOString(),
    submittedAtFormatted: formatSubmittedAtVi(submittedDate),
    score,
    totalQuestions: record.totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
    flaggedCount: reviewData.flaggedQuestions.length,
    accuracyPercent: record.accuracyPercent,
    bandScore: record.bandScore ?? 0,
    isEstimatedBand: record.isEstimatedBand,
    equivalentScore40: equivalentScore40 ?? score,
    questions: reviewData.questions,
    passages: reviewData.passages,
    passageBreakdown,
    questionTypeBreakdown,
    flaggedQuestions: reviewData.flaggedQuestions,
    highlights: reviewData.highlights,
  };
}
