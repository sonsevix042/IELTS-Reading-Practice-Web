export type HighlightColor = "yellow" | "mint" | "rose";

export const HIGHLIGHT_COLORS: readonly HighlightColor[] = [
  "yellow",
  "mint",
  "rose",
] as const;

export const HIGHLIGHT_COLOR_LABELS: Record<HighlightColor, string> = {
  yellow: "Vàng",
  mint: "Xanh bạc hà",
  rose: "Hồng phấn",
};

export interface TextHighlight {
  id: string;
  passageNumber: number;
  paragraphIndex: number;
  startOffset: number;
  endOffset: number;
  color: HighlightColor;
}

export interface TextSegment {
  text: string;
  highlight: TextHighlight | null;
}

function mergeAdjacentSameColor(sorted: TextHighlight[]): TextHighlight[] {
  if (sorted.length <= 1) return sorted;

  const merged: TextHighlight[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i += 1) {
    const curr = sorted[i];
    const prev = merged[merged.length - 1];
    if (prev.color === curr.color && prev.endOffset >= curr.startOffset) {
      merged[merged.length - 1] = {
        ...prev,
        endOffset: Math.max(prev.endOffset, curr.endOffset),
      };
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function normalizeParagraphList(items: TextHighlight[]): TextHighlight[] {
  const valid = items
    .filter((item) => item.endOffset > item.startOffset && item.startOffset >= 0)
    .sort((a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset);
  return mergeAdjacentSameColor(valid);
}

export function addOrUpdateHighlight(
  highlights: TextHighlight[],
  incoming: TextHighlight,
): TextHighlight[] {
  if (incoming.startOffset < 0 || incoming.endOffset <= incoming.startOffset) {
    return highlights;
  }

  const others: TextHighlight[] = [];
  const sameParagraph: TextHighlight[] = [];

  for (const item of highlights) {
    if (
      item.passageNumber === incoming.passageNumber &&
      item.paragraphIndex === incoming.paragraphIndex
    ) {
      if (
        item.endOffset <= incoming.startOffset ||
        item.startOffset >= incoming.endOffset
      ) {
        sameParagraph.push(item);
      } else {
        const hasLeft = item.startOffset < incoming.startOffset;
        const hasRight = item.endOffset > incoming.endOffset;
        if (hasLeft) {
          sameParagraph.push({
            ...item,
            id: hasRight ? `${item.id}__l` : item.id,
            endOffset: incoming.startOffset,
          });
        }
        if (hasRight) {
          sameParagraph.push({
            ...item,
            id: hasLeft ? `${item.id}__r` : item.id,
            startOffset: incoming.endOffset,
          });
        }
      }
    } else {
      others.push(item);
    }
  }

  sameParagraph.push(incoming);
  return [...others, ...normalizeParagraphList(sameParagraph)];
}

export function changeHighlightColor(
  highlights: TextHighlight[],
  id: string,
  color: HighlightColor,
): TextHighlight[] {
  const target = highlights.find((h) => h.id === id);
  if (!target || target.color === color) return highlights;

  const others: TextHighlight[] = [];
  const sameParagraph: TextHighlight[] = [];

  for (const item of highlights) {
    if (
      item.passageNumber === target.passageNumber &&
      item.paragraphIndex === target.paragraphIndex
    ) {
      sameParagraph.push(item.id === id ? { ...item, color } : item);
    } else {
      others.push(item);
    }
  }

  return [...others, ...normalizeParagraphList(sameParagraph)];
}

export function removeHighlight(
  highlights: TextHighlight[],
  id: string,
): TextHighlight[] {
  return highlights.filter((item) => item.id !== id);
}

export function clearPassageHighlights(
  highlights: TextHighlight[],
  passageNumber: number,
): TextHighlight[] {
  return highlights.filter((item) => item.passageNumber !== passageNumber);
}

export function buildHighlightedSegments(
  content: string,
  paragraphHighlights: TextHighlight[],
): TextSegment[] {
  if (content.length === 0) {
    return [];
  }

  if (paragraphHighlights.length === 0) {
    return [{ text: content, highlight: null }];
  }

  const ordered = [...paragraphHighlights]
    .filter((item) => item.endOffset > item.startOffset)
    .sort((a, b) => a.startOffset - b.startOffset || a.endOffset - b.endOffset);

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const item of ordered) {
    const start = Math.max(cursor, Math.min(item.startOffset, content.length));
    const end = Math.max(start, Math.min(item.endOffset, content.length));

    if (start > cursor) {
      segments.push({
        text: content.slice(cursor, start),
        highlight: null,
      });
    }
    if (end > start) {
      segments.push({
        text: content.slice(start, end),
        highlight: item,
      });
    }
    cursor = end;
  }

  if (cursor < content.length) {
    segments.push({
      text: content.slice(cursor),
      highlight: null,
    });
  }

  return segments;
}