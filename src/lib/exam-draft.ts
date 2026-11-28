import {
  HIGHLIGHT_COLORS,
  type HighlightColor,
  type TextHighlight,
} from "./highlight-engine";
import type { SafePassageDTO } from "./ielts-types";

export const EXAM_DRAFT_STORAGE_PREFIX = "ielts-studio-exam-draft-v1";

export interface ExamDraftPayload {
  version: 1;
  testSlug: string;
  scopeKey: string;
  configuredDurationSeconds?: number;
  answers: Record<number, string>;
  flaggedQuestions: number[];
  highlights: TextHighlight[];
  remainingSeconds: number;
  activePassageNumber: number;
  activeQuestionNumber: number;
  updatedAt: string;
}

export interface ExamDraftValidationContext {
  testSlug: string;
  scopeKey: string;
  maxDurationSeconds: number;
  visiblePassages: SafePassageDTO[];
}

export function getExamDraftScopeKey(
  selectedPassageNumber: number | null,
  customDurationMinutes?: number | null,
): string {
  const baseScope =
    selectedPassageNumber !== null
      ? `passage-${selectedPassageNumber}`
      : "full";
  if (
    typeof customDurationMinutes === "number" &&
    Number.isInteger(customDurationMinutes) &&
    customDurationMinutes > 0
  ) {
    return `${baseScope}:duration-${customDurationMinutes}`;
  }
  return baseScope;
}

export function getExamDraftStorageKey(
  testSlug: string,
  selectedPassageNumber: number | null,
  customDurationMinutes?: number | null,
): string {
  return `${EXAM_DRAFT_STORAGE_PREFIX}:${testSlug}:${getExamDraftScopeKey(
    selectedPassageNumber,
    customDurationMinutes,
  )}`;
}

export function serializeExamDraft(payload: ExamDraftPayload): string {
  return JSON.stringify(payload);
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyAnswer(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function getFallbackQuestionNumber(
  visiblePassages: SafePassageDTO[],
  passageNumber: number,
): number {
  const target =
    visiblePassages.find((p) => p.passageNumber === passageNumber) ??
    visiblePassages[0];
  if (!target) return 1;
  const nums: number[] = [];
  for (const g of target.questionGroups) {
    for (const q of g.questions) {
      nums.push(q.questionNumber);
    }
  }
  nums.sort((a, b) => a - b);
  return nums[0] ?? 1;
}

export function parseExamDraft(
  raw: string | null,
  context: ExamDraftValidationContext,
): ExamDraftPayload | null {
  if (!raw || typeof raw !== "string") {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isPlainRecord(parsed)) {
    return null;
  }

  if (
    parsed.version !== 1 ||
    parsed.testSlug !== context.testSlug ||
    parsed.scopeKey !== context.scopeKey
  ) {
    return null;
  }

  if (
    typeof parsed.remainingSeconds !== "number" ||
    !Number.isFinite(parsed.remainingSeconds) ||
    parsed.remainingSeconds < 0
  ) {
    return null;
  }

  if (parsed.configuredDurationSeconds !== undefined) {
    if (
      typeof parsed.configuredDurationSeconds !== "number" ||
      !Number.isInteger(parsed.configuredDurationSeconds) ||
      parsed.configuredDurationSeconds !== context.maxDurationSeconds
    ) {
      return null;
    }
  }

  const remainingSeconds = Math.min(
    context.maxDurationSeconds,
    Math.floor(parsed.remainingSeconds),
  );

  const paragraphCountsByPassage = new Map<number, number>();
  const validQuestionNumbers = new Set<number>();
  const passageByQuestion = new Map<number, number>();

  for (const passage of context.visiblePassages) {
    paragraphCountsByPassage.set(
      passage.passageNumber,
      passage.paragraphs.length,
    );
    for (const group of passage.questionGroups) {
      for (const q of group.questions) {
        validQuestionNumbers.add(q.questionNumber);
        passageByQuestion.set(q.questionNumber, passage.passageNumber);
      }
    }
  }

  const answers: Record<number, string> = {};
  if (isPlainRecord(parsed.answers)) {
    for (const [rawKey, rawVal] of Object.entries(parsed.answers)) {
      const qNum = Number(rawKey);
      if (
        Number.isInteger(qNum) &&
        validQuestionNumbers.has(qNum) &&
        isNonEmptyAnswer(rawVal)
      ) {
        answers[qNum] = rawVal;
      }
    }
  }

  const flaggedSet = new Set<number>();
  if (Array.isArray(parsed.flaggedQuestions)) {
    for (const item of parsed.flaggedQuestions) {
      if (typeof item === "number" && Number.isInteger(item) && validQuestionNumbers.has(item)) {
        flaggedSet.add(item);
      }
    }
  }
  const flaggedQuestions = Array.from(flaggedSet).sort((a, b) => a - b);

  const validColors = new Set<string>(HIGHLIGHT_COLORS);
  const highlights: TextHighlight[] = [];
  const seenHighlightIds = new Set<string>();

  if (Array.isArray(parsed.highlights)) {
    for (const item of parsed.highlights) {
      if (!isPlainRecord(item)) continue;
      const id = typeof item.id === "string" ? item.id.trim() : "";
      const passageNumber = item.passageNumber;
      const paragraphIndex = item.paragraphIndex;
      const startOffset = item.startOffset;
      const endOffset = item.endOffset;
      const color = item.color;

      if (
        !id ||
        seenHighlightIds.has(id) ||
        typeof passageNumber !== "number" ||
        !paragraphCountsByPassage.has(passageNumber) ||
        typeof paragraphIndex !== "number" ||
        !Number.isInteger(paragraphIndex) ||
        paragraphIndex < 0 ||
        paragraphIndex >= (paragraphCountsByPassage.get(passageNumber) ?? 0) ||
        typeof startOffset !== "number" ||
        !Number.isInteger(startOffset) ||
        startOffset < 0 ||
        typeof endOffset !== "number" ||
        !Number.isInteger(endOffset) ||
        endOffset <= startOffset ||
        typeof color !== "string" ||
        !validColors.has(color)
      ) {
        continue;
      }

      seenHighlightIds.add(id);
      highlights.push({
        id,
        passageNumber,
        paragraphIndex,
        startOffset,
        endOffset,
        color: color as HighlightColor,
      });
    }
  }

  const defaultPassageNumber =
    context.visiblePassages[0]?.passageNumber ?? 1;
  const activePassageNumber =
    typeof parsed.activePassageNumber === "number" &&
    paragraphCountsByPassage.has(parsed.activePassageNumber)
      ? parsed.activePassageNumber
      : defaultPassageNumber;

  const candidateQuestion = parsed.activeQuestionNumber;
  const activeQuestionNumber =
    typeof candidateQuestion === "number" &&
    validQuestionNumbers.has(candidateQuestion) &&
    passageByQuestion.get(candidateQuestion) === activePassageNumber
      ? candidateQuestion
      : getFallbackQuestionNumber(context.visiblePassages, activePassageNumber);

  const updatedAt =
    typeof parsed.updatedAt === "string" && parsed.updatedAt.trim().length > 0
      ? parsed.updatedAt
      : new Date().toISOString();

  return {
    version: 1,
    testSlug: context.testSlug,
    scopeKey: context.scopeKey,
    ...(typeof parsed.configuredDurationSeconds === "number"
      ? { configuredDurationSeconds: parsed.configuredDurationSeconds }
      : {}),
    answers,
    flaggedQuestions,
    highlights,
    remainingSeconds,
    activePassageNumber,
    activeQuestionNumber,
    updatedAt,
  };
}

/**
 * Chỉ mở hộp thoại khôi phục khi phiên nháp còn thời gian (> 0s)
 * VÀ có ít nhất 1 tương tác thực chất (trả lời hợp lệ, gắn cờ, hoặc highlight).
 */
export function hasMeaningfulDraftProgress(draft: ExamDraftPayload): boolean {
  if (draft.remainingSeconds <= 0) {
    return false;
  }

  const hasAnswer = Object.values(draft.answers).some((val) =>
    isNonEmptyAnswer(val),
  );
  return (
    hasAnswer ||
    draft.flaggedQuestions.length > 0 ||
    draft.highlights.length > 0
  );
}

export function loadExamDraft(
  storage: Pick<Storage, "getItem" | "removeItem"> | undefined,
  key: string,
  context: ExamDraftValidationContext,
): ExamDraftPayload | null {
  if (!storage) return null;

  let raw: string | null = null;
  try {
    raw = storage.getItem(key);
  } catch {
    return null;
  }

  if (raw === null) {
    return null;
  }

  const parsed = parseExamDraft(raw, context);
  if (!parsed) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage cleanup error in restricted modes
    }
    return null;
  }

  return parsed;
}

export function saveExamDraft(
  storage: Pick<Storage, "setItem"> | undefined,
  key: string,
  payload: ExamDraftPayload,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, serializeExamDraft(payload));
    return true;
  } catch {
    // Gracefully handle QuotaExceededError or disabled storage
    return false;
  }
}

export function clearExamDraft(
  storage: Pick<Storage, "removeItem"> | undefined,
  key: string,
): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage restriction errors
  }
}

export function getMaxHighlightSequence(
  highlights: readonly TextHighlight[],
): number {
  let maxSeq = 0;
  for (const h of highlights) {
    const match = /^hl-(\d+)/.exec(h.id);
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) {
        maxSeq = seq;
      }
    }
  }
  return maxSeq;
}

