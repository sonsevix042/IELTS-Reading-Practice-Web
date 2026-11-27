import { describe, expect, it } from "vitest";
import {
  addOrUpdateHighlight,
  buildHighlightedSegments,
  changeHighlightColor,
  clearPassageHighlights,
  EXAM_THEME_CONFIG,
  findPassageByQuestionNumber,
  formatCountdown,
  getInitialDurationSeconds,
  getInitialQuestionNumber,
  getTimerSeverity,
  removeHighlight,
  resolvePassageSelection,
  type TextHighlight,
} from "@/lib/exam-workspace";
import type { SafePassageDTO } from "@/lib/ielts-types";

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

const samplePassages: SafePassageDTO[] = [
  {
    id: "p1",
    passageNumber: 1,
    title: "Passage 1",
    subtitle: null,
    paragraphs: [{ label: "A", content: "Alpha beta gamma delta." }],
    questionGroups: [
      {
        id: "g1",
        orderIndex: 0,
        questionType: "TFNG",
        startQuestion: 1,
        endQuestion: 2,
        instruction: "Choose TFNG",
        wordLimit: null,
        wordLimitLabel: null,
        sharedOptions: null,
        groupBody: null,
        multiSelectCount: null,
        questions: [
          { id: "q1", questionNumber: 1, prompt: "Q1", options: null },
          { id: "q2", questionNumber: 2, prompt: "Q2", options: null },
        ],
      },
    ],
  },
  {
    id: "p2",
    passageNumber: 2,
    title: "Passage 2",
    subtitle: null,
    paragraphs: [{ label: "A", content: "Second passage text." }],
    questionGroups: [
      {
        id: "g2",
        orderIndex: 0,
        questionType: "YNNG",
        startQuestion: 14,
        endQuestion: 15,
        instruction: "Choose YNNG",
        wordLimit: null,
        wordLimitLabel: null,
        sharedOptions: null,
        groupBody: null,
        multiSelectCount: null,
        questions: [
          { id: "q14", questionNumber: 14, prompt: "Q14", options: null },
          { id: "q15", questionNumber: 15, prompt: "Q15", options: null },
        ],
      },
    ],
  },
];

describe("Sprint 2 Exam Workspace Helpers (TC-01)", () => {
  it("resolves ?passage= query parameters deterministically", () => {
    expect(resolvePassageSelection(undefined, "FULL_TEST", 3)).toEqual({
      selectedPassageNumber: null,
      warning: null,
    });
    expect(resolvePassageSelection("2", "FULL_TEST", 3)).toEqual({
      selectedPassageNumber: 2,
      warning: null,
    });
    expect(resolvePassageSelection(undefined, "SINGLE_PASSAGE", 1)).toEqual({
      selectedPassageNumber: 1,
      warning: null,
    });

    for (const bad of ["0", "-1", "99", "abc", "", ["1", "2"]]) {
      const res = resolvePassageSelection(bad, "FULL_TEST", 3);
      expect(res.selectedPassageNumber).toBeNull();
      expect(res.warning).toBeTruthy();
    }

    const singleOverflow = resolvePassageSelection("2", "SINGLE_PASSAGE", 1);
    expect(singleOverflow.selectedPassageNumber).toBe(1);
    expect(singleOverflow.warning).toContain("Passage 2");
  });

  it("locates initial question and passage numbers accurately", () => {
    expect(getInitialQuestionNumber(samplePassages, 1)).toBe(1);
    expect(getInitialQuestionNumber(samplePassages, 2)).toBe(14);
    expect(findPassageByQuestionNumber(samplePassages, 15)).toBe(2);
    expect(findPassageByQuestionNumber(samplePassages, 99)).toBeNull();
  });

  it("computes initial duration, countdown formatting (including 00:00), and severity thresholds", () => {
    expect(getInitialDurationSeconds(3600, "FULL_TEST", null)).toBe(3600);
    expect(getInitialDurationSeconds(3600, "FULL_TEST", 2)).toBe(1200);
    expect(getInitialDurationSeconds(1200, "SINGLE_PASSAGE", 1)).toBe(1200);

    expect(formatCountdown(3600, true)).toBe("60:00");
    expect(formatCountdown(599, true)).toBe("09:59");
    expect(formatCountdown(0, true)).toBe("00:00");

    expect(formatCountdown(3600, false)).toBe("60 phút");
    expect(formatCountdown(121, false)).toBe("3 phút");
    expect(formatCountdown(59, false)).toBe("< 1 phút");
    expect(formatCountdown(1, false)).toBe("< 1 phút");
    expect(formatCountdown(0, false)).toBe("00:00");

    expect(getTimerSeverity(3600)).toBe("normal");
    expect(getTimerSeverity(600)).toBe("normal");
    expect(getTimerSeverity(599)).toBe("warning");
    expect(getTimerSeverity(120)).toBe("warning");
    expect(getTimerSeverity(119)).toBe("critical");
    expect(getTimerSeverity(1)).toBe("critical");
    expect(getTimerSeverity(0)).toBe("expired");
  });

  it("handles highlight add, 3-way split on different color overlap, and same-color merge", () => {
    const content = "0123456789abcdefghij";
    let list: TextHighlight[] = [];

    // 1. Add base yellow [2, 12)
    list = addOrUpdateHighlight(list, {
      id: "h1",
      passageNumber: 1,
      paragraphIndex: 0,
      startOffset: 2,
      endOffset: 12,
      color: "yellow",
    });
    expect(list).toHaveLength(1);

    // 2. Overlap middle [5, 8) with mint -> splits into 3 clean fragments
    list = addOrUpdateHighlight(list, {
      id: "h2",
      passageNumber: 1,
      paragraphIndex: 0,
      startOffset: 5,
      endOffset: 8,
      color: "mint",
    });
    expect(list).toEqual([
      {
        id: "h1__l",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 2,
        endOffset: 5,
        color: "yellow",
      },
      {
        id: "h2",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 5,
        endOffset: 8,
        color: "mint",
      },
      {
        id: "h1__r",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 8,
        endOffset: 12,
        color: "yellow",
      },
    ]);

    const segmentsAfterSplit = buildHighlightedSegments(content, list);
    expect(segmentsAfterSplit.map((s) => s.text).join("")).toBe(content);

    // 3. Change middle back to yellow -> merges all 3 back into [2, 12)
    list = changeHighlightColor(list, "h2", "yellow");
    expect(list).toHaveLength(1);
    expect(list[0].startOffset).toBe(2);
    expect(list[0].endOffset).toBe(12);
    expect(list[0].color).toBe("yellow");

    // 4. Adjacent same-color add [12, 16) -> merges to [2, 16)
    list = addOrUpdateHighlight(list, {
      id: "h3",
      passageNumber: 1,
      paragraphIndex: 0,
      startOffset: 12,
      endOffset: 16,
      color: "yellow",
    });
    expect(list).toHaveLength(1);
    expect(list[0].startOffset).toBe(2);
    expect(list[0].endOffset).toBe(16);

    // 5. Partial overlap with different color rose [10, 18) -> trims yellow to [2, 10)
    list = addOrUpdateHighlight(list, {
      id: "h4",
      passageNumber: 1,
      paragraphIndex: 0,
      startOffset: 10,
      endOffset: 18,
      color: "rose",
    });
    expect(list.map((h) => [h.startOffset, h.endOffset, h.color])).toEqual([
      [2, 10, "yellow"],
      [10, 18, "rose"],
    ]);

    const reconstructed = buildHighlightedSegments(content, list)
      .map((s) => s.text)
      .join("");
    expect(reconstructed).toBe(content);
  });

  it("removes single highlight and clears only target passage highlights", () => {
    let list: TextHighlight[] = [
      {
        id: "p1-a",
        passageNumber: 1,
        paragraphIndex: 0,
        startOffset: 0,
        endOffset: 5,
        color: "yellow",
      },
      {
        id: "p1-b",
        passageNumber: 1,
        paragraphIndex: 1,
        startOffset: 3,
        endOffset: 9,
        color: "mint",
      },
      {
        id: "p2-a",
        passageNumber: 2,
        paragraphIndex: 0,
        startOffset: 1,
        endOffset: 6,
        color: "rose",
      },
    ];

    list = removeHighlight(list, "p1-a");
    expect(list.map((h) => h.id)).toEqual(["p1-b", "p2-a"]);

    list = clearPassageHighlights(list, 1);
    expect(list.map((h) => h.id)).toEqual(["p2-a"]);
  });

  it("meets WCAG AA (>= 4.5:1) contrast for all dark theme highlight & UI pairs", () => {
    const dark = EXAM_THEME_CONFIG.dark;
    expect(contrastRatio(dark.ink, dark.surfaceBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.inkMuted, dark.surfaceBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(dark.accentInk, dark.accent)).toBeGreaterThanOrEqual(4.5);

    for (const color of ["yellow", "mint", "rose"] as const) {
      const pair = dark.highlights[color];
      expect(contrastRatio(pair.ink, pair.bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});