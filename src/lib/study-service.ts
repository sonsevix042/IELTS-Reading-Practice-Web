import { z } from "zod";
import { locateQuestionEvidenceInPassage } from "./evidence-locator";
import {
  buildQuestionTypeBreakdown,
  computeAccuracyPercent,
  gradeQuestionGroups,
  type GradeableQuestionGroup,
} from "./grader";
import { HIGHLIGHT_COLORS } from "./highlight-engine";
import {
  MAX_STUDY_UNITS,
  STUDY_MODES,
  type GroupBody,
  type OptionItem,
  type PassageParagraph,
  type QuestionTypeValue,
  type SafeQuestionGroupDTO,
  type StudyCatalogDTO,
  type StudyCatalogGroupDTO,
  type StudyCatalogPassageDTO,
  type StudyCatalogTestDTO,
  type StudyExcerptParagraphDTO,
  type StudyGradedQuestionDTO,
  type StudyHighlightItem,
  type StudyModeValue,
  type StudySessionDTO,
  type StudyUnitDTO,
  type StudyUnitGradeDTO,
  type StudyGradeResponseDTO,
  type TestModeValue,
  type ValidationIssue,
} from "./ielts-types";
import { prisma } from "./prisma";
import {
  buildFullStudyParagraphs,
  extractRelevantParagraphsForGroup,
} from "./study-extractor";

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

interface SafeGroupRow {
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
  questions: Array<{
    id: string;
    questionNumber: number;
    prompt: string;
    optionsJson: string | null;
  }>;
}

function toSafeQuestionGroup(group: SafeGroupRow): SafeQuestionGroupDTO {
  return {
    id: group.id,
    orderIndex: group.orderIndex,
    questionType: group.questionType as QuestionTypeValue,
    startQuestion: group.startQuestion,
    endQuestion: group.endQuestion,
    instruction: group.instruction,
    wordLimit: group.wordLimit,
    wordLimitLabel: group.wordLimitLabel,
    sharedOptions: safeJsonParse<OptionItem[] | null>(
      group.sharedOptionsJson,
      null,
    ),
    groupBody: safeJsonParse<GroupBody | null>(group.groupBodyJson, null),
    multiSelectCount: group.multiSelectCount,
    questions: group.questions.map((q) => ({
      id: q.id,
      questionNumber: q.questionNumber,
      prompt: q.prompt,
      options: safeJsonParse<OptionItem[] | null>(q.optionsJson, null),
    })),
  };
}

export async function getStudyCatalogFromDb(): Promise<StudyCatalogDTO> {
  const records = await prisma.test.findMany({
    orderBy: [{ isSeeded: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      source: true,
      topic: true,
      mode: true,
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
              wordLimitLabel: true,
              questions: {
                orderBy: { questionNumber: "asc" },
                select: {
                  questionNumber: true,
                  evidenceQuote: true,
                  evidenceParagraphLabel: true,
                },
              },
            },
          },
        },
      },
    },
  });

  let totalPassages = 0;
  let totalGroups = 0;

  const tests: StudyCatalogTestDTO[] = records.map((test) => {
    let testTotalQuestions = 0;

    const passages: StudyCatalogPassageDTO[] = test.passages.map((passage) => {
      totalPassages += 1;
      const allParagraphs = safeJsonArray<PassageParagraph>(
        passage.paragraphsJson,
      );
      const totalParagraphCount = allParagraphs.length;
      const passageTypesSet = new Set<QuestionTypeValue>();
      let passageQuestions = 0;

      const groups: StudyCatalogGroupDTO[] = passage.questionGroups.map(
        (group) => {
          totalGroups += 1;
          const questionType = group.questionType as QuestionTypeValue;
          passageTypesSet.add(questionType);
          const questionCount = group.questions.length;
          passageQuestions += questionCount;
          const excerptParagraphs = extractRelevantParagraphsForGroup(
            allParagraphs,
            group.questions,
          );

          return {
            id: group.id,
            orderIndex: group.orderIndex,
            questionType,
            startQuestion: group.startQuestion,
            endQuestion: group.endQuestion,
            questionCount,
            wordLimitLabel: group.wordLimitLabel,
            totalParagraphCount,
            relevantParagraphCount: excerptParagraphs.length,
          };
        },
      );

      testTotalQuestions += passageQuestions;

      return {
        id: passage.id,
        passageNumber: passage.passageNumber,
        title: passage.title,
        subtitle: passage.subtitle,
        totalParagraphCount,
        totalQuestions: passageQuestions,
        questionTypes: Array.from(passageTypesSet),
        groups,
      };
    });

    return {
      id: test.id,
      slug: test.slug,
      title: test.title,
      source: test.source,
      topic: test.topic,
      mode: test.mode as TestModeValue,
      isSeeded: test.isSeeded,
      totalQuestions: testTotalQuestions,
      passages,
    };
  });

  return {
    tests,
    stats: {
      totalTests: tests.length,
      totalPassages,
      totalGroups,
    },
  };
}

export type BuildStudySessionResult =
  | { ok: true; session: StudySessionDTO }
  | { ok: false; status: 400 | 404; error: string };

export async function buildStudySessionFromDb(input: {
  mode: unknown;
  ids: unknown;
}): Promise<BuildStudySessionResult> {
  if (
    typeof input.mode !== "string" ||
    !(STUDY_MODES as readonly string[]).includes(input.mode)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Chế độ luyện tập (mode) chỉ chấp nhận \"groups\" hoặc \"passages\".",
    };
  }
  const mode = input.mode as StudyModeValue;

  if (!Array.isArray(input.ids)) {
    return {
      ok: false,
      status: 400,
      error: "Danh sách mã phần luyện tập (ids) không hợp lệ.",
    };
  }

  if (input.ids.length > MAX_STUDY_UNITS) {
    return {
      ok: false,
      status: 400,
      error: `Mỗi phiên luyện tập chỉ hỗ trợ tối đa ${MAX_STUDY_UNITS} phần.`,
    };
  }

  const dedupedIds: string[] = [];
  const seenIds = new Set<string>();
  for (const rawId of input.ids) {
    if (typeof rawId !== "string") {
      return {
        ok: false,
        status: 400,
        error: "Mã định danh phần luyện tập phải là chuỗi hợp lệ.",
      };
    }
    const trimmed = rawId.trim();
    if (!trimmed) continue;
    if (trimmed.length > 120) {
      return {
        ok: false,
        status: 400,
        error: "Mã định danh phần luyện tập vượt quá độ dài cho phép.",
      };
    }
    if (!seenIds.has(trimmed)) {
      seenIds.add(trimmed);
      dedupedIds.push(trimmed);
    }
  }

  if (dedupedIds.length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Vui lòng chọn ít nhất 1 dạng bài hoặc Passage để bắt đầu luyện tập.",
    };
  }

  if (dedupedIds.length > MAX_STUDY_UNITS) {
    return {
      ok: false,
      status: 400,
      error: `Mỗi phiên luyện tập tối đa ${MAX_STUDY_UNITS} phần (hiện có ${dedupedIds.length} phần).`,
    };
  }

  if (mode === "groups") {
    const rows = await prisma.questionGroup.findMany({
      where: { id: { in: dedupedIds } },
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
        passage: {
          select: {
            id: true,
            passageNumber: true,
            title: true,
            subtitle: true,
            paragraphsJson: true,
            test: {
              select: {
                id: true,
                slug: true,
                title: true,
                source: true,
                topic: true,
              },
            },
          },
        },
        questions: {
          orderBy: { questionNumber: "asc" },
          select: {
            id: true,
            questionNumber: true,
            prompt: true,
            optionsJson: true,
            evidenceQuote: true,
            evidenceParagraphLabel: true,
          },
        },
      },
    });

    const rowMap = new Map(rows.map((r) => [r.id, r]));
    if (rowMap.size !== dedupedIds.length) {
      return {
        ok: false,
        status: 404,
        error: "Một hoặc nhiều nhóm câu hỏi bạn chọn không tồn tại trong kho đề.",
      };
    }

    let totalQuestions = 0;
    const units: StudyUnitDTO[] = dedupedIds.map((groupId) => {
      const group = rowMap.get(groupId)!;
      const allParagraphs = safeJsonArray<PassageParagraph>(
        group.passage.paragraphsJson,
      );
      const excerptParagraphs = extractRelevantParagraphsForGroup(
        allParagraphs,
        group.questions,
      );
      const safeGroup = toSafeQuestionGroup(group);
      const questionCount = safeGroup.questions.length;
      totalQuestions += questionCount;

      return {
        unitId: group.id,
        unitType: "group",
        testId: group.passage.test.id,
        testSlug: group.passage.test.slug,
        testTitle: group.passage.test.title,
        testSource: group.passage.test.source,
        testTopic: group.passage.test.topic,
        passageId: group.passage.id,
        passageNumber: group.passage.passageNumber,
        passageTitle: group.passage.title,
        passageSubtitle: group.passage.subtitle,
        isExcerpt: true,
        totalParagraphCount: allParagraphs.length,
        relevantParagraphCount: excerptParagraphs.length,
        paragraphs: excerptParagraphs,
        startQuestion: group.startQuestion,
        endQuestion: group.endQuestion,
        questionCount,
        questionGroups: [safeGroup],
      };
    });

    return {
      ok: true,
      session: {
        mode,
        unitIds: dedupedIds,
        units,
        totalQuestions,
      },
    };
  }

  const passageRows = await prisma.passage.findMany({
    where: { id: { in: dedupedIds } },
    select: {
      id: true,
      passageNumber: true,
      title: true,
      subtitle: true,
      paragraphsJson: true,
      test: {
        select: {
          id: true,
          slug: true,
          title: true,
          source: true,
          topic: true,
        },
      },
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
  });

  const passageMap = new Map(passageRows.map((p) => [p.id, p]));
  if (passageMap.size !== dedupedIds.length) {
    return {
      ok: false,
      status: 404,
      error: "Một hoặc nhiều Passage bạn chọn không tồn tại trong kho đề.",
    };
  }

  let totalQuestions = 0;
  const units: StudyUnitDTO[] = dedupedIds.map((passageId) => {
    const passage = passageMap.get(passageId)!;
    const allParagraphs = safeJsonArray<PassageParagraph>(
      passage.paragraphsJson,
    );
    const fullParagraphs = buildFullStudyParagraphs(allParagraphs);
    const safeGroups = passage.questionGroups.map(toSafeQuestionGroup);

    let minQ = Number.POSITIVE_INFINITY;
    let maxQ = 0;
    let count = 0;
    for (const g of safeGroups) {
      count += g.questions.length;
      for (const q of g.questions) {
        minQ = Math.min(minQ, q.questionNumber);
        maxQ = Math.max(maxQ, q.questionNumber);
      }
    }
    totalQuestions += count;

    return {
      unitId: passage.id,
      unitType: "passage",
      testId: passage.test.id,
      testSlug: passage.test.slug,
      testTitle: passage.test.title,
      testSource: passage.test.source,
      testTopic: passage.test.topic,
      passageId: passage.id,
      passageNumber: passage.passageNumber,
      passageTitle: passage.title,
      passageSubtitle: passage.subtitle,
      isExcerpt: false,
      totalParagraphCount: allParagraphs.length,
      relevantParagraphCount: fullParagraphs.length,
      paragraphs: fullParagraphs,
      startQuestion: Number.isFinite(minQ) ? minQ : 0,
      endQuestion: maxQ,
      questionCount: count,
      questionGroups: safeGroups,
    };
  });

  return {
    ok: true,
    session: {
      mode,
      unitIds: dedupedIds,
      units,
      totalQuestions,
    },
  };
}

const studyHighlightSchema = z
  .object({
    id: z
      .string({ error: "highlight.id phải là chuỗi." })
      .trim()
      .min(1, "highlight.id không được rỗng.")
      .max(120, "highlight.id tối đa 120 ký tự."),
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

const studyAnswersMapSchema = z
  .record(
    z.string(),
    z
      .string({ error: "Mỗi giá trị câu trả lời phải là chuỗi." })
      .max(1000, "Mỗi câu trả lời không được vượt quá 1000 ký tự."),
  )
  .refine((obj) => Object.keys(obj).length <= 100, {
    message: "Mỗi phần không được vượt quá 100 câu trả lời.",
  });

const studyGradeRequestSchema = z.object({
  mode: z.enum(STUDY_MODES, {
    error: "mode chỉ chấp nhận \"groups\" hoặc \"passages\".",
  }),
  unitIds: z
    .array(
      z
        .string({ error: "Mỗi unitId phải là chuỗi." })
        .trim()
        .min(1, "unitId không được rỗng.")
        .max(120, "unitId tối đa 120 ký tự."),
    )
    .min(1, "unitIds phải có ít nhất 1 phần.")
    .max(MAX_STUDY_UNITS, `unitIds tối đa ${MAX_STUDY_UNITS} phần.`)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "unitIds không được chứa phần tử trùng lặp.",
    }),
  answersByUnit: z
    .record(z.string(), studyAnswersMapSchema)
    .refine((obj) => Object.keys(obj).length <= MAX_STUDY_UNITS, {
      message: `answersByUnit tối đa ${MAX_STUDY_UNITS} phần.`,
    }),
  flaggedByUnit: z
    .record(
      z.string(),
      z
        .array(
          z
            .number({ error: "Mỗi số câu gắn cờ phải là số nguyên." })
            .int("Mỗi số câu gắn cờ phải là số nguyên.")
            .positive("Số câu gắn cờ phải >= 1."),
        )
        .max(100, "Mỗi phần tối đa 100 câu gắn cờ."),
    )
    .refine((obj) => Object.keys(obj).length <= MAX_STUDY_UNITS, {
      message: `flaggedByUnit tối đa ${MAX_STUDY_UNITS} phần.`,
    })
    .optional()
    .default({}),
  highlightsByUnit: z
    .record(
      z.string(),
      z
        .array(studyHighlightSchema)
        .max(500, "Mỗi phần tối đa 500 vùng highlight."),
    )
    .refine((obj) => Object.keys(obj).length <= MAX_STUDY_UNITS, {
      message: `highlightsByUnit tối đa ${MAX_STUDY_UNITS} phần.`,
    })
    .optional()
    .default({}),
});

interface GradeableGroupDbRow {
  id: string;
  orderIndex: number;
  questionType: string;
  startQuestion: number;
  endQuestion: number;
  instruction: string;
  wordLimit: number | null;
  wordLimitLabel: string | null;
  sharedOptionsJson: string | null;
  multiSelectCount: number | null;
  questions: Array<{
    id: string;
    questionNumber: number;
    prompt: string;
    optionsJson: string | null;
    acceptedAnswersJson: string;
    explanation: string;
    evidenceQuote: string;
    evidenceParagraphLabel: string | null;
  }>;
}

function sanitizeUnitHighlightsAgainstParagraphs(
  rawHighlights: readonly StudyHighlightItem[] | undefined,
  paragraphs: readonly StudyExcerptParagraphDTO[],
): StudyHighlightItem[] {
  if (!rawHighlights || rawHighlights.length === 0) {
    return [];
  }
  const seenIds = new Set<string>();
  const sanitized: StudyHighlightItem[] = [];

  for (const item of rawHighlights) {
    if (
      seenIds.has(item.id) ||
      item.paragraphIndex < 0 ||
      item.paragraphIndex >= paragraphs.length
    ) {
      continue;
    }
    const paraLen = paragraphs[item.paragraphIndex].content.length;
    const startOffset = Math.max(0, Math.min(paraLen, item.startOffset));
    const endOffset = Math.max(0, Math.min(paraLen, item.endOffset));
    if (endOffset <= startOffset) {
      continue;
    }
    seenIds.add(item.id);
    sanitized.push({
      id: item.id,
      paragraphIndex: item.paragraphIndex,
      startOffset,
      endOffset,
      color: item.color,
    });
  }

  return sanitized;
}

function gradeSingleStudyUnit(params: {
  unitId: string;
  passageNumber: number;
  paragraphs: readonly StudyExcerptParagraphDTO[];
  groups: readonly GradeableGroupDbRow[];
  rawAnswers: Record<string, string> | undefined;
  rawFlagged: readonly number[] | undefined;
  rawHighlights: readonly StudyHighlightItem[] | undefined;
}): StudyUnitGradeDTO {
  const validQuestionNumbers = new Set<number>();
  const groupMetaByQuestion = new Map<
    number,
    {
      instruction: string;
      sharedOptions: OptionItem[] | null;
    }
  >();
  const dbQuestionByNumber = new Map<
    number,
    GradeableGroupDbRow["questions"][number] & {
      options: OptionItem[] | null;
      acceptedAnswers: string[];
    }
  >();

  const gradeableGroups: GradeableQuestionGroup[] = params.groups.map((g) => {
    const sharedOptions = safeJsonParse<OptionItem[] | null>(
      g.sharedOptionsJson,
      null,
    );
    return {
      orderIndex: g.orderIndex,
      questionType: g.questionType as QuestionTypeValue,
      startQuestion: g.startQuestion,
      endQuestion: g.endQuestion,
      wordLimit: g.wordLimit,
      sharedOptions,
      multiSelectCount: g.multiSelectCount,
      questions: g.questions.map((q) => {
        validQuestionNumbers.add(q.questionNumber);
        const options = safeJsonParse<OptionItem[] | null>(q.optionsJson, null);
        const acceptedAnswers = safeJsonArray<string>(q.acceptedAnswersJson);
        groupMetaByQuestion.set(q.questionNumber, {
          instruction: g.instruction,
          sharedOptions,
        });
        dbQuestionByNumber.set(q.questionNumber, {
          ...q,
          options,
          acceptedAnswers,
        });
        return {
          questionNumber: q.questionNumber,
          prompt: q.prompt,
          options,
          acceptedAnswers,
        };
      }),
    };
  });

  const filteredAnswers: Record<string, string> = {};
  if (params.rawAnswers) {
    for (const [key, val] of Object.entries(params.rawAnswers)) {
      const qNum = Number(key);
      if (Number.isInteger(qNum) && validQuestionNumbers.has(qNum)) {
        filteredAnswers[String(qNum)] = val;
      }
    }
  }

  const flaggedSet = new Set<number>();
  if (params.rawFlagged) {
    for (const qNum of params.rawFlagged) {
      if (validQuestionNumbers.has(qNum)) {
        flaggedSet.add(qNum);
      }
    }
  }

  const gradedDetails = gradeQuestionGroups(
    params.passageNumber,
    gradeableGroups,
    filteredAnswers,
    flaggedSet,
  );
  const questionTypeBreakdown = buildQuestionTypeBreakdown(gradedDetails);

  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;
  let flaggedCount = 0;

  const questions: StudyGradedQuestionDTO[] = gradedDetails.map((detail) => {
    if (detail.status === "CORRECT") correctCount += 1;
    else if (detail.status === "INCORRECT") incorrectCount += 1;
    else unansweredCount += 1;
    if (detail.isFlagged) flaggedCount += 1;

    const dbQ = dbQuestionByNumber.get(detail.questionNumber);
    const gMeta = groupMetaByQuestion.get(detail.questionNumber);
    const locatedEvidence = locateQuestionEvidenceInPassage(
      {
        passageNumber: params.passageNumber,
        paragraphs: params.paragraphs,
      },
      {
        questionNumber: detail.questionNumber,
        evidenceQuote: dbQ?.evidenceQuote ?? "",
        evidenceParagraphLabel: dbQ?.evidenceParagraphLabel ?? null,
      },
    );

    return {
      ...detail,
      unitId: params.unitId,
      prompt: dbQ?.prompt ?? "",
      instruction: gMeta?.instruction ?? "",
      options: dbQ?.options ?? null,
      sharedOptions: gMeta?.sharedOptions ?? null,
      explanation: dbQ?.explanation ?? "",
      evidenceQuote: dbQ?.evidenceQuote ?? "",
      evidenceParagraphLabel: dbQ?.evidenceParagraphLabel ?? null,
      locatedEvidence,
    };
  });

  const totalQuestions = questions.length;
  return {
    unitId: params.unitId,
    score: correctCount,
    totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
    flaggedCount,
    accuracyPercent: computeAccuracyPercent(correctCount, totalQuestions),
    questionTypeBreakdown,
    questions,
    sanitizedHighlights: sanitizeUnitHighlightsAgainstParagraphs(
      params.rawHighlights,
      params.paragraphs,
    ),
  };
}

export type GradeStudySessionResult =
  | { ok: true; status: 200; result: StudyGradeResponseDTO }
  | { ok: false; status: 400 | 404; error: string; errors?: ValidationIssue[] };

export async function gradeStudySession(
  rawPayload: unknown,
): Promise<GradeStudySessionResult> {
  if (
    rawPayload === null ||
    typeof rawPayload !== "object" ||
    Array.isArray(rawPayload)
  ) {
    return {
      ok: false,
      status: 400,
      error: "Dữ liệu chấm điểm luyện tập phải là một đối tượng JSON hợp lệ.",
      errors: [
        {
          path: "root",
          message: "Payload gốc phải là JSON object.",
        },
      ],
    };
  }

  const parsed = studyGradeRequestSchema.safeParse(rawPayload);
  if (!parsed.success) {
    const errors: ValidationIssue[] = parsed.error.issues.map((issue) => ({
      path: issue.path.join(".") || "root",
      message: issue.message,
    }));
    return {
      ok: false,
      status: 400,
      error: errors[0]?.message ?? "Dữ liệu kiểm tra đáp án không hợp lệ.",
      errors,
    };
  }

  const payload = parsed.data;
  const units: StudyUnitGradeDTO[] = [];

  if (payload.mode === "groups") {
    const groupRows = await prisma.questionGroup.findMany({
      where: { id: { in: payload.unitIds } },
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
        multiSelectCount: true,
        passage: {
          select: {
            passageNumber: true,
            paragraphsJson: true,
          },
        },
        questions: {
          orderBy: { questionNumber: "asc" },
          select: {
            id: true,
            questionNumber: true,
            prompt: true,
            optionsJson: true,
            acceptedAnswersJson: true,
            explanation: true,
            evidenceQuote: true,
            evidenceParagraphLabel: true,
          },
        },
      },
    });

    const groupMap = new Map(groupRows.map((g) => [g.id, g]));
    if (groupMap.size !== payload.unitIds.length) {
      return {
        ok: false,
        status: 404,
        error: "Không tìm thấy một hoặc nhiều nhóm câu hỏi cần kiểm tra.",
      };
    }

    for (const unitId of payload.unitIds) {
      const group = groupMap.get(unitId)!;
      const allParagraphs = safeJsonArray<PassageParagraph>(
        group.passage.paragraphsJson,
      );
      const unitParagraphs = extractRelevantParagraphsForGroup(
        allParagraphs,
        group.questions,
      );
      units.push(
        gradeSingleStudyUnit({
          unitId,
          passageNumber: group.passage.passageNumber,
          paragraphs: unitParagraphs,
          groups: [group],
          rawAnswers: payload.answersByUnit[unitId],
          rawFlagged: payload.flaggedByUnit[unitId],
          rawHighlights: payload.highlightsByUnit[unitId],
        }),
      );
    }
  } else {
    const passageRows = await prisma.passage.findMany({
      where: { id: { in: payload.unitIds } },
      select: {
        id: true,
        passageNumber: true,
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
            multiSelectCount: true,
            questions: {
              orderBy: { questionNumber: "asc" },
              select: {
                id: true,
                questionNumber: true,
                prompt: true,
                optionsJson: true,
                acceptedAnswersJson: true,
                explanation: true,
                evidenceQuote: true,
                evidenceParagraphLabel: true,
              },
            },
          },
        },
      },
    });

    const passageMap = new Map(passageRows.map((p) => [p.id, p]));
    if (passageMap.size !== payload.unitIds.length) {
      return {
        ok: false,
        status: 404,
        error: "Không tìm thấy một hoặc nhiều Passage cần kiểm tra.",
      };
    }

    for (const unitId of payload.unitIds) {
      const passage = passageMap.get(unitId)!;
      const allParagraphs = safeJsonArray<PassageParagraph>(
        passage.paragraphsJson,
      );
      const unitParagraphs = buildFullStudyParagraphs(allParagraphs);
      units.push(
        gradeSingleStudyUnit({
          unitId,
          passageNumber: passage.passageNumber,
          paragraphs: unitParagraphs,
          groups: passage.questionGroups,
          rawAnswers: payload.answersByUnit[unitId],
          rawFlagged: payload.flaggedByUnit[unitId],
          rawHighlights: payload.highlightsByUnit[unitId],
        }),
      );
    }
  }

  let totalScore = 0;
  let totalQuestions = 0;
  for (const unit of units) {
    totalScore += unit.score;
    totalQuestions += unit.totalQuestions;
  }

  return {
    ok: true,
    status: 200,
    result: {
      ok: true,
      mode: payload.mode as StudyModeValue,
      totalScore,
      totalQuestions,
      overallAccuracyPercent: computeAccuracyPercent(totalScore, totalQuestions),
      units,
    },
  };
}