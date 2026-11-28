import { countIeltsWords } from "./exam-questions";
import {
  COMPLETION_QUESTION_TYPES,
  QUESTION_TYPE_META,
  type GradedAttemptResult,
  type GradedQuestionDetail,
  type OptionItem,
  type PassageBreakdownItem,
  type QuestionGradingStatus,
  type QuestionTypeBreakdownItem,
  type QuestionTypeValue,
  type TestModeValue,
} from "./ielts-types";
import { normalizeWhitespaceAndQuotes } from "./text-normalize";

export interface GradeableQuestion {
  questionNumber: number;
  prompt: string;
  options: OptionItem[] | null;
  acceptedAnswers: string[];
}

export interface GradeableQuestionGroup {
  orderIndex: number;
  questionType: QuestionTypeValue;
  startQuestion: number;
  endQuestion: number;
  wordLimit: number | null;
  sharedOptions: OptionItem[] | null;
  multiSelectCount: number | null;
  questions: GradeableQuestion[];
}

export interface GradeablePassage {
  passageNumber: number;
  title: string;
  questionGroups: GradeableQuestionGroup[];
}

export interface GradeTestInput {
  attemptMode: TestModeValue;
  passageNumber: number | null;
  visiblePassages: readonly GradeablePassage[];
  answers: Record<string, string>;
  flaggedQuestions: readonly number[];
}

const IELTS_ACADEMIC_BAND_THRESHOLDS: ReadonlyArray<{
  minScore: number;
  band: number;
}> = [
  { minScore: 39, band: 9.0 },
  { minScore: 37, band: 8.5 },
  { minScore: 35, band: 8.0 },
  { minScore: 33, band: 7.5 },
  { minScore: 30, band: 7.0 },
  { minScore: 27, band: 6.5 },
  { minScore: 23, band: 6.0 },
  { minScore: 19, band: 5.5 },
  { minScore: 15, band: 5.0 },
  { minScore: 13, band: 4.5 },
  { minScore: 10, band: 4.0 },
  { minScore: 8, band: 3.5 },
  { minScore: 6, band: 3.0 },
  { minScore: 4, band: 2.5 },
  { minScore: 3, band: 2.0 },
  { minScore: 2, band: 1.5 },
  { minScore: 1, band: 1.0 },
  { minScore: 0, band: 0.0 },
];

/**
 * Chuẩn hóa đáp án chuẩn khảo thí IELTS Reading:
 * - Quy chuẩn khoảng trắng đầu/cuối/kép, smart quotes và en/em-dash.
 * - Không phân biệt chữ hoa/thường.
 * - Giữ nguyên ký tự học thuật (% . - ') để đồng nhất với countIeltsWords & wordLimit.
 */
export function normalizeIeltsAnswer(input: string): string {
  return normalizeWhitespaceAndQuotes(input).toLowerCase();
}

export function scoreToIeltsBand(rawScore40: number): number {
  if (!Number.isFinite(rawScore40)) {
    return 0.0;
  }
  const clamped = Math.max(0, Math.min(40, Math.round(rawScore40)));
  for (const tier of IELTS_ACADEMIC_BAND_THRESHOLDS) {
    if (clamped >= tier.minScore) {
      return tier.band;
    }
  }
  return 0.0;
}

export function calculateEstimatedBand(
  score: number,
  totalQuestions: number,
): { bandScore: number; equivalentScore40: number } {
  if (totalQuestions <= 0 || !Number.isFinite(score)) {
    return { bandScore: 0.0, equivalentScore40: 0 };
  }
  const safeScore = Math.max(0, Math.min(totalQuestions, score));
  const equivalentScore40 = Math.max(
    0,
    Math.min(40, Math.round((safeScore / totalQuestions) * 40)),
  );
  return {
    bandScore: scoreToIeltsBand(equivalentScore40),
    equivalentScore40,
  };
}

export function computeAccuracyPercent(correct: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((correct / total) * 1000) / 10;
}

function resolveRawAnswer(
  answers: Record<string, string>,
  questionNumber: number,
): string {
  const val = answers[String(questionNumber)];
  return typeof val === "string" ? val : "";
}

function buildOutcome(
  params: {
    questionNumber: number;
    passageNumber: number;
    questionType: QuestionTypeValue;
    wordLimit: number | null;
    wordCount: number;
    exceededWordLimit: boolean;
    userAnswer: string;
    acceptedAnswers: string[];
    groupAcceptedAnswers: string[] | null;
    isFlagged: boolean;
    status: QuestionGradingStatus;
  },
): GradedQuestionDetail {
  return {
    ...params,
    isCorrect: params.status === "CORRECT",
    isUnanswered: params.status === "UNANSWERED",
  };
}

function gradeStandardQuestion(
  group: GradeableQuestionGroup,
  question: GradeableQuestion,
  passageNumber: number,
  rawAnswer: string,
  isFlagged: boolean,
): GradedQuestionDetail {
  const trimmed = rawAnswer.trim();
  const wordCount = countIeltsWords(rawAnswer);
  const isCompletion = COMPLETION_QUESTION_TYPES.has(group.questionType);

  if (trimmed.length === 0) {
    return buildOutcome({
      questionNumber: question.questionNumber,
      passageNumber,
      questionType: group.questionType,
      wordLimit: group.wordLimit,
      wordCount: 0,
      exceededWordLimit: false,
      userAnswer: "",
      acceptedAnswers: [...question.acceptedAnswers],
      groupAcceptedAnswers: null,
      isFlagged,
      status: "UNANSWERED",
    });
  }

  if (
    isCompletion &&
    group.wordLimit !== null &&
    group.wordLimit >= 1 &&
    wordCount > group.wordLimit
  ) {
    return buildOutcome({
      questionNumber: question.questionNumber,
      passageNumber,
      questionType: group.questionType,
      wordLimit: group.wordLimit,
      wordCount,
      exceededWordLimit: true,
      userAnswer: trimmed,
      acceptedAnswers: [...question.acceptedAnswers],
      groupAcceptedAnswers: null,
      isFlagged,
      status: "INCORRECT",
    });
  }

  const normalizedUser = normalizeIeltsAnswer(rawAnswer);
  const matched = question.acceptedAnswers.some(
    (variant) => normalizeIeltsAnswer(variant) === normalizedUser,
  );

  return buildOutcome({
    questionNumber: question.questionNumber,
    passageNumber,
    questionType: group.questionType,
    wordLimit: group.wordLimit,
    wordCount,
    exceededWordLimit: false,
    userAnswer: trimmed,
    acceptedAnswers: [...question.acceptedAnswers],
    groupAcceptedAnswers: null,
    isFlagged,
    status: matched ? "CORRECT" : "INCORRECT",
  });
}

function gradeMcqMultiGroup(
  group: GradeableQuestionGroup,
  passageNumber: number,
  answers: Record<string, string>,
  flaggedSet: ReadonlySet<number>,
): GradedQuestionDetail[] {
  const optionPool =
    group.sharedOptions && group.sharedOptions.length > 0
      ? group.sharedOptions
      : (group.questions[0]?.options ?? []);

  const optionOrder = new Map<string, number>();
  const optionCanonicalByNorm = new Map<string, string>();
  optionPool.forEach((opt, idx) => {
    const cleanKey = opt.key.trim();
    const norm = normalizeIeltsAnswer(cleanKey);
    if (!optionOrder.has(norm)) {
      optionOrder.set(norm, idx);
      optionCanonicalByNorm.set(norm, cleanKey);
    }
  });

  const sortedQuestions = [...group.questions].sort(
    (a, b) => a.questionNumber - b.questionNumber,
  );

  const acceptedPoolByNorm = new Map<string, string>();
  for (const q of sortedQuestions) {
    for (const ans of q.acceptedAnswers) {
      const clean = ans.trim();
      const norm = normalizeIeltsAnswer(clean);
      if (norm && !acceptedPoolByNorm.has(norm)) {
        acceptedPoolByNorm.set(norm, optionCanonicalByNorm.get(norm) ?? clean);
      }
    }
  }

  const groupAcceptedAnswers = Array.from(acceptedPoolByNorm.entries())
    .sort((a, b) => {
      const ordA = optionOrder.get(a[0]) ?? Number.MAX_SAFE_INTEGER;
      const ordB = optionOrder.get(b[0]) ?? Number.MAX_SAFE_INTEGER;
      return ordA - ordB;
    })
    .map(([, canonical]) => canonical);

  const limit = Math.max(1, group.multiSelectCount ?? sortedQuestions.length);
  const creditedKeys = new Set<string>();

  return sortedQuestions.map((q) => {
    const raw = resolveRawAnswer(answers, q.questionNumber);
    const trimmed = raw.trim();
    const isFlagged = flaggedSet.has(q.questionNumber);

    if (trimmed.length === 0) {
      return buildOutcome({
        questionNumber: q.questionNumber,
        passageNumber,
        questionType: group.questionType,
        wordLimit: null,
        wordCount: 0,
        exceededWordLimit: false,
        userAnswer: "",
        acceptedAnswers: [...q.acceptedAnswers],
        groupAcceptedAnswers,
        isFlagged,
        status: "UNANSWERED",
      });
    }

    const norm = normalizeIeltsAnswer(raw);
    const canCredit =
      acceptedPoolByNorm.has(norm) &&
      !creditedKeys.has(norm) &&
      creditedKeys.size < limit;

    if (canCredit) {
      creditedKeys.add(norm);
    }

    return buildOutcome({
      questionNumber: q.questionNumber,
      passageNumber,
      questionType: group.questionType,
      wordLimit: null,
      wordCount: countIeltsWords(raw),
      exceededWordLimit: false,
      userAnswer: trimmed,
      acceptedAnswers: [...q.acceptedAnswers],
      groupAcceptedAnswers,
      isFlagged,
      status: canCredit ? "CORRECT" : "INCORRECT",
    });
  });
}

interface CountAccumulator {
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
}

function accumulateStatus(
  bucket: CountAccumulator,
  status: QuestionGradingStatus,
): void {
  bucket.totalQuestions += 1;
  if (status === "CORRECT") {
    bucket.correctCount += 1;
  } else if (status === "INCORRECT") {
    bucket.incorrectCount += 1;
  } else {
    bucket.unansweredCount += 1;
  }
}

export function gradeQuestionGroups(
  passageNumber: number,
  questionGroups: readonly GradeableQuestionGroup[],
  answers: Record<string, string>,
  flaggedSet: ReadonlySet<number>,
): GradedQuestionDetail[] {
  const orderedGroups = [...questionGroups].sort(
    (a, b) => a.orderIndex - b.orderIndex,
  );
  const details: GradedQuestionDetail[] = [];

  for (const group of orderedGroups) {
    const groupDetails: GradedQuestionDetail[] =
      group.questionType === "MCQ_MULTI"
        ? gradeMcqMultiGroup(group, passageNumber, answers, flaggedSet)
        : [...group.questions]
            .sort((a, b) => a.questionNumber - b.questionNumber)
            .map((q) =>
              gradeStandardQuestion(
                group,
                q,
                passageNumber,
                resolveRawAnswer(answers, q.questionNumber),
                flaggedSet.has(q.questionNumber),
              ),
            );
    details.push(...groupDetails);
  }

  return details;
}

export function buildQuestionTypeBreakdown(
  details: readonly GradedQuestionDetail[],
): QuestionTypeBreakdownItem[] {
  const typeBuckets = new Map<
    QuestionTypeValue,
    CountAccumulator & { questionType: QuestionTypeValue }
  >();

  for (const detail of details) {
    let typeBucket = typeBuckets.get(detail.questionType);
    if (!typeBucket) {
      typeBucket = {
        questionType: detail.questionType,
        totalQuestions: 0,
        correctCount: 0,
        incorrectCount: 0,
        unansweredCount: 0,
      };
      typeBuckets.set(detail.questionType, typeBucket);
    }
    accumulateStatus(typeBucket, detail.status);
  }

  return Array.from(typeBuckets.values()).map((bucket) => {
    const meta = QUESTION_TYPE_META[bucket.questionType];
    return {
      questionType: bucket.questionType,
      label: meta.label,
      shortLabel: meta.shortLabel,
      categoryVi: meta.categoryVi,
      totalQuestions: bucket.totalQuestions,
      correctCount: bucket.correctCount,
      incorrectCount: bucket.incorrectCount,
      unansweredCount: bucket.unansweredCount,
      accuracyPercent: computeAccuracyPercent(
        bucket.correctCount,
        bucket.totalQuestions,
      ),
    };
  });
}

export function gradeTestAttempt(input: GradeTestInput): GradedAttemptResult {
  const orderedPassages = [...input.visiblePassages].sort(
    (a, b) => a.passageNumber - b.passageNumber,
  );
  const flaggedSet = new Set<number>(input.flaggedQuestions);

  const orderedGroupDetails: GradedQuestionDetail[] = [];
  const passageBreakdown: PassageBreakdownItem[] = [];

  for (const passage of orderedPassages) {
    const passageCounts: CountAccumulator = {
      totalQuestions: 0,
      correctCount: 0,
      incorrectCount: 0,
      unansweredCount: 0,
    };
    let minQuestion = Number.POSITIVE_INFINITY;
    let maxQuestion = 0;

    const passageDetails = gradeQuestionGroups(
      passage.passageNumber,
      passage.questionGroups,
      input.answers,
      flaggedSet,
    );

    for (const detail of passageDetails) {
      orderedGroupDetails.push(detail);
      minQuestion = Math.min(minQuestion, detail.questionNumber);
      maxQuestion = Math.max(maxQuestion, detail.questionNumber);
      accumulateStatus(passageCounts, detail.status);
    }

    passageBreakdown.push({
      passageNumber: passage.passageNumber,
      passageTitle: passage.title,
      startQuestion: Number.isFinite(minQuestion) ? minQuestion : 0,
      endQuestion: maxQuestion,
      ...passageCounts,
      accuracyPercent: computeAccuracyPercent(
        passageCounts.correctCount,
        passageCounts.totalQuestions,
      ),
    });
  }

  const questionTypeBreakdown = buildQuestionTypeBreakdown(orderedGroupDetails);
  const allDetails = [...orderedGroupDetails].sort(
    (a, b) => a.questionNumber - b.questionNumber,
  );

  const totals: CountAccumulator = {
    totalQuestions: 0,
    correctCount: 0,
    incorrectCount: 0,
    unansweredCount: 0,
  };
  let flaggedCount = 0;

  for (const detail of allDetails) {
    accumulateStatus(totals, detail.status);
    if (detail.isFlagged) {
      flaggedCount += 1;
    }
  }

  const isOfficialFullTest =
    input.attemptMode === "FULL_TEST" &&
    input.passageNumber === null &&
    totals.totalQuestions === 40;

  const isEstimatedBand = !isOfficialFullTest;
  const bandData = isOfficialFullTest
    ? {
        bandScore: scoreToIeltsBand(totals.correctCount),
        equivalentScore40: totals.correctCount,
      }
    : calculateEstimatedBand(totals.correctCount, totals.totalQuestions);

  return {
    score: totals.correctCount,
    totalQuestions: totals.totalQuestions,
    correctCount: totals.correctCount,
    incorrectCount: totals.incorrectCount,
    unansweredCount: totals.unansweredCount,
    flaggedCount,
    accuracyPercent: computeAccuracyPercent(
      totals.correctCount,
      totals.totalQuestions,
    ),
    bandScore: bandData.bandScore,
    isEstimatedBand,
    equivalentScore40: bandData.equivalentScore40,
    questions: allDetails,
    passageBreakdown,
    questionTypeBreakdown,
  };
}
