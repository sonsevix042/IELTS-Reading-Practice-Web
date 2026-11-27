import type {
  OptionItem,
  SafePassageDTO,
  SafeQuestionGroupDTO,
} from "./ielts-types";
import { normalizeWhitespaceAndQuotes } from "./text-normalize";

export interface WordLimitCheckResult {
  wordCount: number;
  wordLimit: number | null;
  exceeded: boolean;
}

export interface SubmissionSummary {
  totalQuestions: number;
  answeredCount: number;
  unansweredCount: number;
  flaggedCount: number;
}

const HAS_ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u;

/**
 * Đếm số từ chuẩn IELTS Reading:
 * - Chuẩn hóa khoảng trắng và ký tự đặc biệt.
 * - Tách theo khoảng trắng sau trim; chỉ tính token chứa chữ hoặc số Unicode.
 * - Từ nối gạch ngang (VD: "well-known", "counter-illumination") được tính 1 từ.
 */
export function countIeltsWords(input: string): number {
  const normalized = normalizeWhitespaceAndQuotes(input);
  if (!normalized) return 0;

  return normalized
    .split(" ")
    .filter((token) => HAS_ALPHANUMERIC_REGEX.test(token)).length;
}

export function checkWordLimit(
  answer: string,
  wordLimit: number | null,
): WordLimitCheckResult {
  const wordCount = countIeltsWords(answer);
  const exceeded =
    wordLimit !== null && wordLimit >= 1 && wordCount > wordLimit;
  return {
    wordCount,
    wordLimit,
    exceeded,
  };
}

export function isQuestionAnswered(
  answer: string | undefined | null,
): boolean {
  return typeof answer === "string" && answer.trim().length > 0;
}

export function getMcqMultiOptionPool(
  group: SafeQuestionGroupDTO,
): OptionItem[] {
  if (group.sharedOptions && group.sharedOptions.length > 0) {
    return group.sharedOptions;
  }
  return group.questions[0]?.options ?? [];
}

function buildOptionLookup(optionPool: readonly OptionItem[]): {
  keyByUpper: Map<string, string>;
  orderByKey: Map<string, number>;
} {
  const keyByUpper = new Map<string, string>();
  const orderByKey = new Map<string, number>();

  optionPool.forEach((opt, idx) => {
    const cleanKey = opt.key.trim();
    const upper = cleanKey.toUpperCase();
    if (!keyByUpper.has(upper)) {
      keyByUpper.set(upper, cleanKey);
      orderByKey.set(cleanKey, idx);
    }
  });

  return { keyByUpper, orderByKey };
}

export function getMcqMultiSelectedKeys(
  group: SafeQuestionGroupDTO,
  answers: Record<number, string>,
): string[] {
  const optionPool = getMcqMultiOptionPool(group);
  if (optionPool.length === 0) return [];

  const { keyByUpper, orderByKey } = buildOptionLookup(optionPool);
  const limit = Math.max(
    1,
    group.multiSelectCount ?? group.questions.length,
  );

  const sortedQuestions = [...group.questions].sort(
    (a, b) => a.questionNumber - b.questionNumber,
  );

  const selected: string[] = [];
  const seen = new Set<string>();

  for (const q of sortedQuestions) {
    const raw = answers[q.questionNumber];
    if (!isQuestionAnswered(raw)) continue;
    const canonical = keyByUpper.get(raw.trim().toUpperCase());
    if (!canonical || seen.has(canonical)) continue;
    seen.add(canonical);
    selected.push(canonical);
    if (selected.length >= limit) break;
  }

  return selected.sort(
    (a, b) => (orderByKey.get(a) ?? 0) - (orderByKey.get(b) ?? 0),
  );
}

export function toggleMcqMultiSelection(
  group: SafeQuestionGroupDTO,
  answers: Record<number, string>,
  toggledKey: string,
  isSubmitted = false,
): Record<number, string> {
  if (isSubmitted) {
    return answers;
  }

  const optionPool = getMcqMultiOptionPool(group);
  if (optionPool.length === 0) {
    return answers;
  }

  const { keyByUpper, orderByKey } = buildOptionLookup(optionPool);
  const canonicalToggled = keyByUpper.get(toggledKey.trim().toUpperCase());
  if (!canonicalToggled) {
    return answers;
  }

  const limit = Math.max(
    1,
    group.multiSelectCount ?? group.questions.length,
  );
  const currentSelected = getMcqMultiSelectedKeys(group, answers);

  let nextSelected: string[];
  if (currentSelected.includes(canonicalToggled)) {
    nextSelected = currentSelected.filter((k) => k !== canonicalToggled);
  } else {
    if (currentSelected.length >= limit) {
      return answers;
    }
    nextSelected = [...currentSelected, canonicalToggled].sort(
      (a, b) => (orderByKey.get(a) ?? 0) - (orderByKey.get(b) ?? 0),
    );
  }

  const sortedQuestions = [...group.questions].sort(
    (a, b) => a.questionNumber - b.questionNumber,
  );
  const nextAnswers: Record<number, string> = { ...answers };
  sortedQuestions.forEach((q, idx) => {
    nextAnswers[q.questionNumber] = nextSelected[idx] ?? "";
  });

  return nextAnswers;
}

export function getSharedOptionUsageMap(
  group: SafeQuestionGroupDTO,
  answers: Record<number, string>,
): Map<string, number[]> {
  const usage = new Map<string, number[]>();
  const sortedQuestions = [...group.questions].sort(
    (a, b) => a.questionNumber - b.questionNumber,
  );

  for (const q of sortedQuestions) {
    const raw = answers[q.questionNumber];
    if (!isQuestionAnswered(raw)) continue;
    const keyUpper = raw.trim().toUpperCase();
    const list = usage.get(keyUpper) ?? [];
    list.push(q.questionNumber);
    usage.set(keyUpper, list);
  }

  return usage;
}

export function countAnsweredQuestions(
  questionNumbers: readonly number[],
  answers: Record<number, string>,
): number {
  let count = 0;
  for (const qNum of questionNumbers) {
    if (isQuestionAnswered(answers[qNum])) {
      count += 1;
    }
  }
  return count;
}

export function getPassageAnsweredCount(
  passage: SafePassageDTO,
  answers: Record<number, string>,
): { answered: number; total: number } {
  let total = 0;
  let answered = 0;

  for (const group of passage.questionGroups) {
    for (const q of group.questions) {
      total += 1;
      if (isQuestionAnswered(answers[q.questionNumber])) {
        answered += 1;
      }
    }
  }

  return { answered, total };
}

export function computeSubmissionSummary(
  passages: readonly SafePassageDTO[],
  answers: Record<number, string>,
  flaggedQuestions: ReadonlySet<number>,
): SubmissionSummary {
  const validQuestionNumbers: number[] = [];
  for (const p of passages) {
    for (const g of p.questionGroups) {
      for (const q of g.questions) {
        validQuestionNumbers.push(q.questionNumber);
      }
    }
  }

  const validSet = new Set(validQuestionNumbers);
  const totalQuestions = validQuestionNumbers.length;
  const answeredCount = countAnsweredQuestions(validQuestionNumbers, answers);
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);

  let flaggedCount = 0;
  for (const qNum of flaggedQuestions) {
    if (validSet.has(qNum)) {
      flaggedCount += 1;
    }
  }

  return {
    totalQuestions,
    answeredCount,
    unansweredCount,
    flaggedCount,
  };
}

export * from "./exam-draft";

