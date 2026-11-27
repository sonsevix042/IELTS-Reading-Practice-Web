import type { TextHighlight } from "./highlight-engine";
import type { PassageParagraph } from "./ielts-types";
import { normalizeWhitespaceAndQuotes } from "./text-normalize";

export interface NormalizedIndexMap {
  normalized: string;
  origStartByNorm: number[];
  origEndByNorm: number[];
}

export interface LocatedQuestionEvidence {
  questionNumber: number;
  passageNumber: number;
  paragraphIndex: number | null;
  paragraphLabel: string | null;
  startOffset: number | null;
  endOffset: number | null;
  found: boolean;
}

export interface ParagraphEvidenceSpan {
  questionNumber: number;
  startOffset: number;
  endOffset: number;
}

export interface EvidenceOverlaySegment {
  startOffset: number;
  endOffset: number;
  text: string;
  highlight: TextHighlight | null;
  evidenceQuestionNumbers: number[];
  startingEvidenceQuestionNumbers: number[];
  isActiveEvidence: boolean;
}

function normalizeSingleNonWhitespaceChar(ch: string): string {
  if (
    ch === "\u201C" ||
    ch === "\u201D" ||
    ch === "\u201E" ||
    ch === "\u201F"
  ) {
    return '"';
  }
  if (
    ch === "\u2018" ||
    ch === "\u2019" ||
    ch === "\u201A" ||
    ch === "\u201B"
  ) {
    return "'";
  }
  if (ch === "\u2013" || ch === "\u2014") {
    return "-";
  }
  return ch;
}

/**
 * Chuẩn hóa chuỗi theo đúng quy chuẩn khoảng trắng, smart quotes và en/em-dash
 * đồng thời giữ bảng ánh xạ 1-1 từ mỗi vị trí ký tự chuẩn hóa về chỉ số UTF-16 gốc.
 */
export function normalizeWithIndexMap(content: string): NormalizedIndexMap {
  const normChars: string[] = [];
  const origStartByNorm: number[] = [];
  const origEndByNorm: number[] = [];

  let hasNonWsStarted = false;
  let wsRunStart = -1;

  for (let i = 0; i < content.length; i += 1) {
    const ch = content[i];
    if (/\s/.test(ch)) {
      if (hasNonWsStarted && wsRunStart === -1) {
        wsRunStart = i;
      }
      continue;
    }

    if (hasNonWsStarted && wsRunStart !== -1) {
      normChars.push(" ");
      origStartByNorm.push(wsRunStart);
      origEndByNorm.push(i);
      wsRunStart = -1;
    }

    hasNonWsStarted = true;
    normChars.push(normalizeSingleNonWhitespaceChar(ch));
    origStartByNorm.push(i);
    origEndByNorm.push(i + 1);
  }

  return {
    normalized: normChars.join(""),
    origStartByNorm,
    origEndByNorm,
  };
}

/**
 * Chuyển chữ thường theo từng ký tự UTF-16, giữ nguyên bất biến độ dài 1-1
 * (bỏ qua ký tự mở rộng độ dài khi lowercase như \u0130 -> i\u0307) để không lệch bảng chỉ số.
 */
export function toLengthPreservingLowercase(input: string): string {
  let out = "";
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const lower = ch.toLowerCase();
    out += lower.length === 1 ? lower : ch;
  }
  return out;
}

export function locateEvidenceInParagraph(
  content: string,
  evidenceQuote: string,
): { startOffset: number; endOffset: number } | null {
  const normQuote = normalizeWhitespaceAndQuotes(evidenceQuote);
  if (!normQuote || !content) {
    return null;
  }

  const { normalized, origStartByNorm, origEndByNorm } =
    normalizeWithIndexMap(content);

  let matchIdx = normalized.indexOf(normQuote);
  let matchLen = normQuote.length;

  if (matchIdx === -1) {
    const lowerContent = toLengthPreservingLowercase(normalized);
    const lowerQuote = toLengthPreservingLowercase(normQuote);
    matchIdx = lowerContent.indexOf(lowerQuote);
    matchLen = lowerQuote.length;
  }

  if (matchIdx === -1 || matchLen === 0) {
    return null;
  }

  const startOffset = origStartByNorm[matchIdx];
  const endOffset = origEndByNorm[matchIdx + matchLen - 1];
  if (
    startOffset === undefined ||
    endOffset === undefined ||
    endOffset <= startOffset
  ) {
    return null;
  }

  return { startOffset, endOffset };
}

export function locateQuestionEvidenceInPassage(
  passage: {
    passageNumber: number;
    paragraphs: readonly PassageParagraph[];
  },
  question: {
    questionNumber: number;
    evidenceQuote: string;
    evidenceParagraphLabel: string | null;
  },
): LocatedQuestionEvidence {
  const targetLabel =
    question.evidenceParagraphLabel?.trim().toUpperCase() || null;
  const labelParaIndex = targetLabel
    ? passage.paragraphs.findIndex(
        (p) => (p.label ?? "").trim().toUpperCase() === targetLabel,
      )
    : -1;

  if (labelParaIndex >= 0) {
    const para = passage.paragraphs[labelParaIndex];
    const hit = locateEvidenceInParagraph(para.content, question.evidenceQuote);
    if (hit) {
      return {
        questionNumber: question.questionNumber,
        passageNumber: passage.passageNumber,
        paragraphIndex: labelParaIndex,
        paragraphLabel: para.label?.trim() || targetLabel,
        startOffset: hit.startOffset,
        endOffset: hit.endOffset,
        found: true,
      };
    }
  }

  for (let idx = 0; idx < passage.paragraphs.length; idx += 1) {
    if (idx === labelParaIndex) continue;
    const para = passage.paragraphs[idx];
    const hit = locateEvidenceInParagraph(para.content, question.evidenceQuote);
    if (hit) {
      return {
        questionNumber: question.questionNumber,
        passageNumber: passage.passageNumber,
        paragraphIndex: idx,
        paragraphLabel: para.label?.trim() || null,
        startOffset: hit.startOffset,
        endOffset: hit.endOffset,
        found: true,
      };
    }
  }

  return {
    questionNumber: question.questionNumber,
    passageNumber: passage.passageNumber,
    paragraphIndex: labelParaIndex >= 0 ? labelParaIndex : null,
    paragraphLabel: targetLabel,
    startOffset: null,
    endOffset: null,
    found: false,
  };
}

export function locateAllEvidenceInPassage(passage: {
  passageNumber: number;
  paragraphs: readonly PassageParagraph[];
  questionGroups: ReadonlyArray<{
    questions: ReadonlyArray<{
      questionNumber: number;
      evidenceQuote: string;
      evidenceParagraphLabel: string | null;
    }>;
  }>;
}): LocatedQuestionEvidence[] {
  const flatQuestions = passage.questionGroups
    .flatMap((g) => g.questions)
    .sort((a, b) => a.questionNumber - b.questionNumber);

  return flatQuestions.map((q) =>
    locateQuestionEvidenceInPassage(passage, q),
  );
}

/**
 * Chia đoạn văn thành các đoạn nguyên tử theo điểm biên của cả Highlight cá nhân
 * lẫn toàn bộ vùng Dẫn chứng (kể cả khi trùng lặp hoặc giao cắt một phần),
 * bảo đảm ghép lại khớp 100% chuỗi gốc không mất hoặc lặp ký tự.
 */
export function buildEvidenceOverlaySegments(
  content: string,
  paragraphHighlights: readonly TextHighlight[],
  paragraphEvidences: readonly ParagraphEvidenceSpan[],
  activeQuestionNumber: number | null,
): EvidenceOverlaySegment[] {
  const len = content.length;
  if (len === 0) {
    return [];
  }

  const clampedHighlights: TextHighlight[] = [];
  for (const h of paragraphHighlights) {
    const startOffset = Math.max(0, Math.min(len, h.startOffset));
    const endOffset = Math.max(0, Math.min(len, h.endOffset));
    if (endOffset > startOffset) {
      clampedHighlights.push({ ...h, startOffset, endOffset });
    }
  }
  clampedHighlights.sort(
    (a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset,
  );

  const clampedEvidences: ParagraphEvidenceSpan[] = [];
  const seenQuestion = new Set<number>();
  for (const ev of paragraphEvidences) {
    if (seenQuestion.has(ev.questionNumber)) continue;
    const startOffset = Math.max(0, Math.min(len, ev.startOffset));
    const endOffset = Math.max(0, Math.min(len, ev.endOffset));
    if (endOffset > startOffset) {
      seenQuestion.add(ev.questionNumber);
      clampedEvidences.push({
        questionNumber: ev.questionNumber,
        startOffset,
        endOffset,
      });
    }
  }
  clampedEvidences.sort(
    (a, b) =>
      a.questionNumber - b.questionNumber || a.startOffset - b.startOffset,
  );

  if (clampedHighlights.length === 0 && clampedEvidences.length === 0) {
    return [
      {
        startOffset: 0,
        endOffset: len,
        text: content,
        highlight: null,
        evidenceQuestionNumbers: [],
        startingEvidenceQuestionNumbers: [],
        isActiveEvidence: false,
      },
    ];
  }

  const boundaries = new Set<number>([0, len]);
  for (const h of clampedHighlights) {
    boundaries.add(h.startOffset);
    boundaries.add(h.endOffset);
  }
  for (const ev of clampedEvidences) {
    boundaries.add(ev.startOffset);
    boundaries.add(ev.endOffset);
  }

  const sortedPoints = Array.from(boundaries).sort((a, b) => a - b);
  const segments: EvidenceOverlaySegment[] = [];

  for (let i = 0; i < sortedPoints.length - 1; i += 1) {
    const startOffset = sortedPoints[i];
    const endOffset = sortedPoints[i + 1];
    if (endOffset <= startOffset) continue;

    const highlight =
      clampedHighlights.find(
        (h) => h.startOffset <= startOffset && h.endOffset >= endOffset,
      ) ?? null;

    const evidenceQuestionNumbers: number[] = [];
    const startingEvidenceQuestionNumbers: number[] = [];
    for (const ev of clampedEvidences) {
      if (ev.startOffset <= startOffset && ev.endOffset >= endOffset) {
        evidenceQuestionNumbers.push(ev.questionNumber);
      }
      if (ev.startOffset === startOffset) {
        startingEvidenceQuestionNumbers.push(ev.questionNumber);
      }
    }

    segments.push({
      startOffset,
      endOffset,
      text: content.slice(startOffset, endOffset),
      highlight,
      evidenceQuestionNumbers,
      startingEvidenceQuestionNumbers,
      isActiveEvidence:
        activeQuestionNumber !== null &&
        evidenceQuestionNumbers.includes(activeQuestionNumber),
    });
  }

  return segments;
}
