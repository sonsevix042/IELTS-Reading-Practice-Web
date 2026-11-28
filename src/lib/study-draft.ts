import { formatCountUp } from "./exam-timer";
import { HIGHLIGHT_COLORS, type HighlightColor } from "./highlight-engine";
import {
  QUESTION_TYPE_META,
  type StudyGradedQuestionDTO,
  type StudyHighlightItem,
  type StudyModeValue,
  type StudySessionDTO,
  type StudyUnitDTO,
  type StudyUnitGradeDTO,
} from "./ielts-types";

export { formatCountUp };

export const STUDY_SESSION_STORAGE_PREFIX = "ielts-studio-study-session-v1";

export interface StudySessionStoredState {
  version: 1;
  mode: StudyModeValue;
  unitIds: string[];
  answersByUnit: Record<string, Record<number, string>>;
  flaggedByUnit: Record<string, number[]>;
  highlightsByUnit: Record<string, StudyHighlightItem[]>;
  elapsedSeconds: number;
  activeUnitId: string;
  activeQuestionByUnit: Record<string, number>;
  gradesByUnit: Record<string, StudyUnitGradeDTO>;
  updatedAt: string;
}

export function getStudySessionStorageKey(
  mode: StudyModeValue,
  unitIds: readonly string[],
): string {
  return `${STUDY_SESSION_STORAGE_PREFIX}:${mode}:${unitIds.join(",")}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function getUnitValidQuestionNumbers(unit: StudyUnitDTO): Set<number> {
  const valid = new Set<number>();
  for (const group of unit.questionGroups) {
    for (const q of group.questions) {
      valid.add(q.questionNumber);
    }
  }
  return valid;
}

function getFallbackQuestionForUnit(unit: StudyUnitDTO): number {
  const nums = Array.from(getUnitValidQuestionNumbers(unit)).sort(
    (a, b) => a - b,
  );
  return nums[0] ?? unit.startQuestion ?? 1;
}

function sanitizeUnitHighlights(
  rawList: unknown,
  paragraphLengths: readonly number[],
): StudyHighlightItem[] {
  if (!Array.isArray(rawList)) {
    return [];
  }
  const validColors = new Set<string>(HIGHLIGHT_COLORS);
  const seenIds = new Set<string>();
  const sanitized: StudyHighlightItem[] = [];

  for (const item of rawList) {
    if (!isPlainRecord(item)) continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const paragraphIndex = item.paragraphIndex;
    const startOffset = item.startOffset;
    const endOffset = item.endOffset;
    const color = item.color;

    if (
      !id ||
      seenIds.has(id) ||
      typeof paragraphIndex !== "number" ||
      !Number.isInteger(paragraphIndex) ||
      paragraphIndex < 0 ||
      paragraphIndex >= paragraphLengths.length ||
      typeof startOffset !== "number" ||
      !Number.isFinite(startOffset) ||
      typeof endOffset !== "number" ||
      !Number.isFinite(endOffset) ||
      typeof color !== "string" ||
      !validColors.has(color)
    ) {
      continue;
    }

    const paraLen = paragraphLengths[paragraphIndex];
    const clampedStart = Math.max(0, Math.min(paraLen, Math.trunc(startOffset)));
    const clampedEnd = Math.max(0, Math.min(paraLen, Math.trunc(endOffset)));
    if (clampedEnd <= clampedStart) {
      continue;
    }

    seenIds.add(id);
    sanitized.push({
      id,
      paragraphIndex,
      startOffset: clampedStart,
      endOffset: clampedEnd,
      color: color as HighlightColor,
    });
  }

  return sanitized;
}

function isValidStoredStudyQuestion(
  raw: unknown,
  validQuestions: ReadonlySet<number>,
  paragraphLengths: readonly number[],
): raw is StudyGradedQuestionDTO {
  if (!isPlainRecord(raw)) return false;
  if (
    typeof raw.questionNumber !== "number" ||
    !Number.isInteger(raw.questionNumber) ||
    !validQuestions.has(raw.questionNumber) ||
    typeof raw.questionType !== "string" ||
    !(raw.questionType in QUESTION_TYPE_META) ||
    typeof raw.status !== "string" ||
    !["CORRECT", "INCORRECT", "UNANSWERED"].includes(raw.status) ||
    !Array.isArray(raw.acceptedAnswers) ||
    typeof raw.explanation !== "string" ||
    typeof raw.evidenceQuote !== "string" ||
    !isPlainRecord(raw.locatedEvidence)
  ) {
    return false;
  }

  const loc = raw.locatedEvidence;
  if (loc.paragraphIndex !== null) {
    if (
      typeof loc.paragraphIndex !== "number" ||
      !Number.isInteger(loc.paragraphIndex) ||
      loc.paragraphIndex < 0 ||
      loc.paragraphIndex >= paragraphLengths.length
    ) {
      return false;
    }
    const paraLen = paragraphLengths[loc.paragraphIndex];
    if (
      loc.startOffset !== null &&
      (typeof loc.startOffset !== "number" ||
        !Number.isInteger(loc.startOffset) ||
        loc.startOffset < 0 ||
        loc.startOffset > paraLen)
    ) {
      return false;
    }
    if (
      loc.endOffset !== null &&
      (typeof loc.endOffset !== "number" ||
        !Number.isInteger(loc.endOffset) ||
        loc.endOffset < 0 ||
        loc.endOffset > paraLen)
    ) {
      return false;
    }
  }

  return true;
}

function sanitizeStoredUnitGrade(
  raw: unknown,
  unit: StudyUnitDTO,
  validQuestions: ReadonlySet<number>,
  paragraphLengths: readonly number[],
): StudyUnitGradeDTO | null {
  if (!isPlainRecord(raw) || raw.unitId !== unit.unitId) {
    return null;
  }

  if (
    typeof raw.score !== "number" ||
    !Number.isFinite(raw.score) ||
    typeof raw.totalQuestions !== "number" ||
    !Number.isFinite(raw.totalQuestions) ||
    typeof raw.correctCount !== "number" ||
    !Number.isFinite(raw.correctCount) ||
    typeof raw.incorrectCount !== "number" ||
    !Number.isFinite(raw.incorrectCount) ||
    typeof raw.unansweredCount !== "number" ||
    !Number.isFinite(raw.unansweredCount) ||
    typeof raw.flaggedCount !== "number" ||
    !Number.isFinite(raw.flaggedCount) ||
    typeof raw.accuracyPercent !== "number" ||
    !Number.isFinite(raw.accuracyPercent) ||
    !Array.isArray(raw.questionTypeBreakdown) ||
    !Array.isArray(raw.questions)
  ) {
    return null;
  }

  const validQuestionItems = raw.questions.filter((q) =>
    isValidStoredStudyQuestion(q, validQuestions, paragraphLengths),
  );
  const uniqueQuestionNumbers = new Set(
    validQuestionItems.map((q) => q.questionNumber),
  );

  if (
    validQuestionItems.length !== validQuestions.size ||
    uniqueQuestionNumbers.size !== validQuestions.size
  ) {
    return null;
  }

  return {
    unitId: unit.unitId,
    score: raw.score,
    totalQuestions: raw.totalQuestions,
    correctCount: raw.correctCount,
    incorrectCount: raw.incorrectCount,
    unansweredCount: raw.unansweredCount,
    flaggedCount: raw.flaggedCount,
    accuracyPercent: raw.accuracyPercent,
    questionTypeBreakdown: raw.questionTypeBreakdown as StudyUnitGradeDTO["questionTypeBreakdown"],
    questions: validQuestionItems,
    sanitizedHighlights: sanitizeUnitHighlights(
      raw.sanitizedHighlights,
      paragraphLengths,
    ),
  };
}

export function hasMeaningfulStudyDraftProgress(
  draft: StudySessionStoredState,
): boolean {
  if (Object.keys(draft.gradesByUnit).length > 0) {
    return true;
  }
  for (const unitAnswers of Object.values(draft.answersByUnit)) {
    if (Object.values(unitAnswers).some((val) => isNonEmptyString(val))) {
      return true;
    }
  }
  for (const flaggedList of Object.values(draft.flaggedByUnit)) {
    if (flaggedList.length > 0) {
      return true;
    }
  }
  for (const hlList of Object.values(draft.highlightsByUnit)) {
    if (hlList.length > 0) {
      return true;
    }
  }
  return false;
}

export function parseStudySessionDraft(
  raw: string | null,
  session: StudySessionDTO,
): StudySessionStoredState | null {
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
    parsed.mode !== session.mode ||
    !Array.isArray(parsed.unitIds) ||
    parsed.unitIds.length !== session.unitIds.length ||
    !parsed.unitIds.every((id, idx) => id === session.unitIds[idx])
  ) {
    return null;
  }

  const unitById = new Map<string, StudyUnitDTO>();
  const validQuestionsByUnit = new Map<string, Set<number>>();
  const paragraphLengthsByUnit = new Map<string, number[]>();

  for (const unit of session.units) {
    unitById.set(unit.unitId, unit);
    validQuestionsByUnit.set(unit.unitId, getUnitValidQuestionNumbers(unit));
    paragraphLengthsByUnit.set(
      unit.unitId,
      unit.paragraphs.map((p) => p.content.length),
    );
  }

  const answersByUnit: Record<string, Record<number, string>> = {};
  if (isPlainRecord(parsed.answersByUnit)) {
    for (const [unitId, rawUnitAnswers] of Object.entries(parsed.answersByUnit)) {
      const validSet = validQuestionsByUnit.get(unitId);
      if (!validSet || !isPlainRecord(rawUnitAnswers)) continue;
      const cleaned: Record<number, string> = {};
      for (const [rawQ, rawVal] of Object.entries(rawUnitAnswers)) {
        const qNum = Number(rawQ);
        if (
          Number.isInteger(qNum) &&
          validSet.has(qNum) &&
          isNonEmptyString(rawVal)
        ) {
          cleaned[qNum] = rawVal;
        }
      }
      if (Object.keys(cleaned).length > 0) {
        answersByUnit[unitId] = cleaned;
      }
    }
  }

  const flaggedByUnit: Record<string, number[]> = {};
  if (isPlainRecord(parsed.flaggedByUnit)) {
    for (const [unitId, rawFlagged] of Object.entries(parsed.flaggedByUnit)) {
      const validSet = validQuestionsByUnit.get(unitId);
      if (!validSet || !Array.isArray(rawFlagged)) continue;
      const cleanedSet = new Set<number>();
      for (const qNum of rawFlagged) {
        if (
          typeof qNum === "number" &&
          Number.isInteger(qNum) &&
          validSet.has(qNum)
        ) {
          cleanedSet.add(qNum);
        }
      }
      if (cleanedSet.size > 0) {
        flaggedByUnit[unitId] = Array.from(cleanedSet).sort((a, b) => a - b);
      }
    }
  }

  const highlightsByUnit: Record<string, StudyHighlightItem[]> = {};
  if (isPlainRecord(parsed.highlightsByUnit)) {
    for (const [unitId, rawHighlights] of Object.entries(
      parsed.highlightsByUnit,
    )) {
      const paraLengths = paragraphLengthsByUnit.get(unitId);
      if (!paraLengths) continue;
      const cleaned = sanitizeUnitHighlights(rawHighlights, paraLengths);
      if (cleaned.length > 0) {
        highlightsByUnit[unitId] = cleaned;
      }
    }
  }

  const gradesByUnit: Record<string, StudyUnitGradeDTO> = {};
  if (isPlainRecord(parsed.gradesByUnit)) {
    for (const [unitId, rawGrade] of Object.entries(parsed.gradesByUnit)) {
      const unit = unitById.get(unitId);
      const validSet = validQuestionsByUnit.get(unitId);
      const paraLengths = paragraphLengthsByUnit.get(unitId);
      if (!unit || !validSet || !paraLengths) continue;
      const cleanedGrade = sanitizeStoredUnitGrade(
        rawGrade,
        unit,
        validSet,
        paraLengths,
      );
      if (cleanedGrade) {
        gradesByUnit[unitId] = cleanedGrade;
      }
    }
  }

  const elapsedSeconds =
    typeof parsed.elapsedSeconds === "number" &&
    Number.isFinite(parsed.elapsedSeconds) &&
    parsed.elapsedSeconds >= 0
      ? Math.floor(parsed.elapsedSeconds)
      : 0;

  const fallbackUnitId = session.units[0]?.unitId ?? "";
  const activeUnitId =
    typeof parsed.activeUnitId === "string" && unitById.has(parsed.activeUnitId)
      ? parsed.activeUnitId
      : fallbackUnitId;

  const activeQuestionByUnit: Record<string, number> = {};
  const rawActiveQMap = isPlainRecord(parsed.activeQuestionByUnit)
    ? parsed.activeQuestionByUnit
    : {};
  for (const unit of session.units) {
    const validSet = validQuestionsByUnit.get(unit.unitId);
    const candidate = rawActiveQMap[unit.unitId];
    activeQuestionByUnit[unit.unitId] =
      typeof candidate === "number" &&
      Number.isInteger(candidate) &&
      validSet?.has(candidate)
        ? candidate
        : getFallbackQuestionForUnit(unit);
  }

  const updatedAt =
    typeof parsed.updatedAt === "string" && parsed.updatedAt.trim().length > 0
      ? parsed.updatedAt
      : new Date().toISOString();

  return {
    version: 1,
    mode: session.mode,
    unitIds: [...session.unitIds],
    answersByUnit,
    flaggedByUnit,
    highlightsByUnit,
    elapsedSeconds,
    activeUnitId,
    activeQuestionByUnit,
    gradesByUnit,
    updatedAt,
  };
}

export function loadStudySessionDraft(
  storage: Pick<Storage, "getItem" | "removeItem"> | undefined,
  key: string,
  session: StudySessionDTO,
): StudySessionStoredState | null {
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

  const parsed = parseStudySessionDraft(raw, session);
  if (!parsed) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage cleanup restrictions
    }
    return null;
  }

  return parsed;
}

export function saveStudySessionDraft(
  storage: Pick<Storage, "setItem"> | undefined,
  key: string,
  payload: StudySessionStoredState,
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearStudySessionDraft(
  storage: Pick<Storage, "removeItem"> | undefined,
  key: string,
): void {
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage cleanup restrictions
  }
}