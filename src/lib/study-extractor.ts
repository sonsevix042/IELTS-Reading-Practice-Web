import { locateQuestionEvidenceInPassage } from "./evidence-locator";
import type { PassageParagraph, StudyExcerptParagraphDTO } from "./ielts-types";

export interface ExtractableStudyQuestion {
  questionNumber: number;
  evidenceQuote: string;
  evidenceParagraphLabel: string | null;
}

export function resolveStudyParagraphLabel(
  paragraph: PassageParagraph,
  originalIndex: number,
): string {
  const rawLabel = paragraph.label?.trim();
  return rawLabel && rawLabel.length > 0
    ? rawLabel
    : `Đoạn ${originalIndex + 1}`;
}

export function extractRelevantParagraphsForGroup(
  paragraphs: readonly PassageParagraph[],
  questions: readonly ExtractableStudyQuestion[],
): StudyExcerptParagraphDTO[] {
  if (paragraphs.length === 0) {
    return [];
  }

  const matchedIndices = new Set<number>();
  for (const question of questions) {
    const located = locateQuestionEvidenceInPassage(
      { passageNumber: 1, paragraphs },
      question,
    );
    if (
      located.paragraphIndex !== null &&
      located.paragraphIndex >= 0 &&
      located.paragraphIndex < paragraphs.length
    ) {
      matchedIndices.add(located.paragraphIndex);
    }
  }

  // Fallback an toàn: nếu 0 đoạn khớp bằng chứng, giữ nguyên toàn bộ đoạn gốc
  const orderedIndices =
    matchedIndices.size > 0
      ? Array.from(matchedIndices).sort((a, b) => a - b)
      : paragraphs.map((_, idx) => idx);

  let prevIndex = -1;
  return orderedIndices.map((originalIndex) => {
    const paragraph = paragraphs[originalIndex];
    const omittedBeforeCount = Math.max(0, originalIndex - prevIndex - 1);
    prevIndex = originalIndex;
    return {
      originalIndex,
      label: resolveStudyParagraphLabel(paragraph, originalIndex),
      content: paragraph.content,
      omittedBeforeCount,
    };
  });
}

export function buildFullStudyParagraphs(
  paragraphs: readonly PassageParagraph[],
): StudyExcerptParagraphDTO[] {
  return paragraphs.map((paragraph, originalIndex) => ({
    originalIndex,
    label: resolveStudyParagraphLabel(paragraph, originalIndex),
    content: paragraph.content,
    omittedBeforeCount: 0,
  }));
}

export function getTrailingOmittedParagraphCount(
  paragraphs: readonly StudyExcerptParagraphDTO[],
  totalParagraphCount: number,
): number {
  if (paragraphs.length === 0 || totalParagraphCount <= 0) {
    return 0;
  }
  const lastOriginalIndex = paragraphs[paragraphs.length - 1].originalIndex;
  return Math.max(0, totalParagraphCount - 1 - lastOriginalIndex);
}