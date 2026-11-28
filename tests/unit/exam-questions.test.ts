import { describe, expect, it } from "vitest";
import {
  checkWordLimit,
  clearExamDraft,
  computeSubmissionSummary,
  countAnsweredQuestions,
  countIeltsWords,
  EXAM_THEMES,
  EXAM_THEME_CONFIG,
  getExamDraftScopeKey,
  getExamDraftStorageKey,
  getMaxHighlightSequence,
  getMcqMultiSelectedKeys,
  getPassageAnsweredCount,
  getSharedOptionUsageMap,
  hasMeaningfulDraftProgress,
  isQuestionAnswered,
  loadExamDraft,
  parseExamDraft,
  saveExamDraft,
  serializeExamDraft,
  toggleMcqMultiSelection,
  type ExamDraftPayload,
} from "@/lib/exam-workspace";
import type { SafePassageDTO, SafeQuestionGroupDTO } from "@/lib/ielts-types";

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
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

const sampleMcqMultiGroup: SafeQuestionGroupDTO = {
  id: "g-multi",
  orderIndex: 1,
  questionType: "MCQ_MULTI",
  startQuestion: 23,
  endQuestion: 24,
  instruction: "Choose TWO letters, A–E.",
  wordLimit: null,
  wordLimitLabel: null,
  sharedOptions: [
    { key: "A", text: "Option A" },
    { key: "B", text: "Option B" },
    { key: "C", text: "Option C" },
    { key: "D", text: "Option D" },
    { key: "E", text: "Option E" },
  ],
  groupBody: null,
  multiSelectCount: 2,
  questions: [
    { id: "q23", questionNumber: 23, prompt: "Factor 1", options: null },
    { id: "q24", questionNumber: 24, prompt: "Factor 2", options: null },
  ],
};

const samplePassages: SafePassageDTO[] = [
  {
    id: "p2",
    passageNumber: 2,
    title: "Passage 2",
    subtitle: null,
    paragraphs: [
      { label: "A", content: "First paragraph of passage two." },
      { label: "B", content: "Second paragraph of passage two." },
    ],
    questionGroups: [
      {
        id: "g-head",
        orderIndex: 0,
        questionType: "MATCHING_HEADINGS",
        startQuestion: 14,
        endQuestion: 15,
        instruction: "Choose headings.",
        wordLimit: null,
        wordLimitLabel: null,
        sharedOptions: [
          { key: "i", text: "Heading i" },
          { key: "ii", text: "Heading ii" },
          { key: "iii", text: "Heading iii" },
        ],
        groupBody: null,
        multiSelectCount: null,
        questions: [
          { id: "q14", questionNumber: 14, prompt: "Paragraph A", options: null },
          { id: "q15", questionNumber: 15, prompt: "Paragraph B", options: null },
        ],
      },
      sampleMcqMultiGroup,
    ],
  },
];

describe("Sprint 3 Exam Questions, Word Count, MCQ_MULTI & Draft Logic (TC-01)", () => {
  it("counts IELTS words accurately across whitespace, punctuation, numbers, and hyphens", () => {
    expect(countIeltsWords("")).toBe(0);
    expect(countIeltsWords("   ")).toBe(0);
    expect(countIeltsWords("...")).toBe(0);
    expect(countIeltsWords("---")).toBe(0);
    expect(countIeltsWords("bacteria ,")).toBe(1);
    expect(countIeltsWords("1990s")).toBe(1);
    expect(countIeltsWords("25%")).toBe(1);
    expect(countIeltsWords("3.5")).toBe(1);
    expect(countIeltsWords("well-known")).toBe(1);
    expect(countIeltsWords("counter-illumination")).toBe(1);
    expect(countIeltsWords("double-hulled outrigger")).toBe(2);
    expect(countIeltsWords("  very   luminous  bacteria  ")).toBe(3);

    expect(checkWordLimit("well-known bacteria", 2)).toEqual({
      wordCount: 2,
      wordLimit: 2,
      exceeded: false,
    });
    expect(checkWordLimit("very luminous bacteria", 2)).toEqual({
      wordCount: 3,
      wordLimit: 2,
      exceeded: true,
    });
    expect(checkWordLimit("one two three four", null)).toEqual({
      wordCount: 4,
      wordLimit: null,
      exceeded: false,
    });
  });

  it("handles MCQ_MULTI reverse-order selection, cap enforcement, left compaction, and guard cases", () => {
    let answers: Record<number, string> = {};

    // Select C first -> assigned to Q23
    answers = toggleMcqMultiSelection(sampleMcqMultiGroup, answers, "C");
    expect(answers).toEqual({ 23: "C", 24: "" });
    expect(getMcqMultiSelectedKeys(sampleMcqMultiGroup, answers)).toEqual(["C"]);

    // Select A second (reverse order) -> canonical order ["A", "C"]
    answers = toggleMcqMultiSelection(sampleMcqMultiGroup, answers, "A");
    expect(answers).toEqual({ 23: "A", 24: "C" });
    expect(getMcqMultiSelectedKeys(sampleMcqMultiGroup, answers)).toEqual([
      "A",
      "C",
    ]);

    // Cap at 2 -> selecting B is ignored
    const afterCapAttempt = toggleMcqMultiSelection(
      sampleMcqMultiGroup,
      answers,
      "B",
    );
    expect(afterCapAttempt).toEqual({ 23: "A", 24: "C" });

    // Unknown option key is ignored
    expect(
      toggleMcqMultiSelection(sampleMcqMultiGroup, answers, "Z"),
    ).toEqual(answers);

    // Submitted exam ignores toggle
    expect(
      toggleMcqMultiSelection(sampleMcqMultiGroup, answers, "A", true),
    ).toEqual(answers);

    // Deselect A -> Q23 compacts to C, Q24 cleared
    answers = toggleMcqMultiSelection(sampleMcqMultiGroup, answers, "A");
    expect(answers).toEqual({ 23: "C", 24: "" });

    // Deselect C -> both cleared
    answers = toggleMcqMultiSelection(sampleMcqMultiGroup, answers, "C");
    expect(answers).toEqual({ 23: "", 24: "" });

    // Compact left when draft has a gap (Q23 empty, Q24 = "C") and fallback limit when multiSelectCount is null
    const fallbackGroup: SafeQuestionGroupDTO = {
      ...sampleMcqMultiGroup,
      sharedOptions: null,
      multiSelectCount: null,
      questions: [
        {
          id: "q23",
          questionNumber: 23,
          prompt: "F1",
          options: sampleMcqMultiGroup.sharedOptions,
        },
        {
          id: "q24",
          questionNumber: 24,
          prompt: "F2",
          options: sampleMcqMultiGroup.sharedOptions,
        },
      ],
    };
    const compacted = toggleMcqMultiSelection(
      fallbackGroup,
      { 23: "", 24: "C" },
      "E",
    );
    expect(compacted).toEqual({ 23: "C", 24: "E" });
  });

  it("computes answered status, matching option usage, and submission summaries accurately", () => {
    expect(isQuestionAnswered(undefined)).toBe(false);
    expect(isQuestionAnswered("")).toBe(false);
    expect(isQuestionAnswered("   ")).toBe(false);
    expect(isQuestionAnswered("TRUE")).toBe(true);

    const answers = { 14: "ii", 15: "   ", 23: "A" };
    expect(countAnsweredQuestions([14, 15, 23, 24], answers)).toBe(2);
    expect(getPassageAnsweredCount(samplePassages[0], answers)).toEqual({
      answered: 2,
      total: 4,
    });

    const usageMap = getSharedOptionUsageMap(
      samplePassages[0].questionGroups[0],
      { 14: "ii", 15: "ii" },
    );
    expect(usageMap.get("II")).toEqual([14, 15]);

    // Out-of-scope flag (99) is ignored in scoped summary
    const summary = computeSubmissionSummary(
      samplePassages,
      answers,
      new Set([14, 99]),
    );
    expect(summary).toEqual({
      totalQuestions: 4,
      answeredCount: 2,
      unansweredCount: 2,
      flaggedCount: 1,
    });
  });

  it("isolates draft keys by scope, validates/filters payloads against visiblePassages, and handles QuotaExceededError", () => {
    expect(getExamDraftScopeKey(null)).toBe("full");
    expect(getExamDraftScopeKey(2)).toBe("passage-2");
    expect(getExamDraftStorageKey("academic-full-test-01", null)).toBe(
      "ielts-studio-exam-draft-v1:academic-full-test-01:full",
    );
    expect(getExamDraftStorageKey("academic-full-test-01", 2)).toBe(
      "ielts-studio-exam-draft-v1:academic-full-test-01:passage-2",
    );

    const context = {
      testSlug: "academic-full-test-01",
      scopeKey: "passage-2",
      maxDurationSeconds: 1200,
      visiblePassages: samplePassages,
    };

    // Corrupt JSON returns null
    expect(parseExamDraft("{broken json", context)).toBeNull();

    // Meaningful progress requires remainingSeconds > 0 AND interaction
    const idleDraft: ExamDraftPayload = {
      version: 1,
      testSlug: "academic-full-test-01",
      scopeKey: "passage-2",
      answers: { 14: "   " },
      flaggedQuestions: [],
      highlights: [],
      remainingSeconds: 1100,
      activePassageNumber: 2,
      activeQuestionNumber: 14,
      updatedAt: "2026-11-27T00:00:00.000Z",
    };
    expect(hasMeaningfulDraftProgress(idleDraft)).toBe(false);

    const zeroTimerDraft: ExamDraftPayload = {
      ...idleDraft,
      answers: { 14: "ii" },
      remainingSeconds: 0,
    };
    expect(hasMeaningfulDraftProgress(zeroTimerDraft)).toBe(false);

    const highlightOnlyDraft: ExamDraftPayload = {
      ...idleDraft,
      highlights: [
        {
          id: "hl-4",
          passageNumber: 2,
          paragraphIndex: 0,
          startOffset: 0,
          endOffset: 5,
          color: "yellow",
        },
      ],
    };
    expect(hasMeaningfulDraftProgress(highlightOnlyDraft)).toBe(true);
    expect(getMaxHighlightSequence(highlightOnlyDraft.highlights)).toBe(4);

    // Filter out-of-scope answers, flags, highlights & invalid offsets
    const dirtyRaw = serializeExamDraft({
      version: 1,
      testSlug: "academic-full-test-01",
      scopeKey: "passage-2",
      answers: { 1: "TRUE", 14: "ii", 15: "   " },
      flaggedQuestions: [1, 14, 14, 99],
      highlights: [
        {
          id: "hl-1",
          passageNumber: 1,
          paragraphIndex: 0,
          startOffset: 0,
          endOffset: 5,
          color: "yellow",
        },
        {
          id: "hl-2",
          passageNumber: 2,
          paragraphIndex: 9,
          startOffset: 0,
          endOffset: 5,
          color: "mint",
        },
        {
          id: "hl-3",
          passageNumber: 2,
          paragraphIndex: 1,
          startOffset: 2,
          endOffset: 10,
          color: "mint",
        },
      ],
      remainingSeconds: 9999,
      activePassageNumber: 1,
      activeQuestionNumber: 1,
      updatedAt: "2026-11-27T00:00:00.000Z",
    });

    const cleaned = parseExamDraft(dirtyRaw, context);
    expect(cleaned).not.toBeNull();
    expect(cleaned!.answers).toEqual({ 14: "ii" });
    expect(cleaned!.flaggedQuestions).toEqual([14]);
    expect(cleaned!.highlights).toEqual([
      {
        id: "hl-3",
        passageNumber: 2,
        paragraphIndex: 1,
        startOffset: 2,
        endOffset: 10,
        color: "mint",
      },
    ]);
    expect(cleaned!.remainingSeconds).toBe(1200);
    expect(cleaned!.activePassageNumber).toBe(2);
    expect(cleaned!.activeQuestionNumber).toBe(14);

    // QuotaExceededError and corrupt load cleanup do not throw
    const throwingStorage = {
      setItem() {
        throw new DOMException("Quota exceeded", "QuotaExceededError");
      },
    };
    expect(saveExamDraft(throwingStorage, "k", highlightOnlyDraft)).toBe(false);

    const store = new Map<string, string>([["bad-key", "{bad"]]);
    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    expect(loadExamDraft(mockStorage, "bad-key", context)).toBeNull();
    expect(store.has("bad-key")).toBe(false);

    clearExamDraft(mockStorage, "bad-key");
  });

  it("meets WCAG AA (>= 4.5:1) contrast for answered, warning, flag, input, and activeRing tokens across all 3 themes", () => {
    for (const themeId of EXAM_THEMES) {
      const tokens = EXAM_THEME_CONFIG[themeId];
      expect(contrastRatio(tokens.answeredInk, tokens.answeredBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.warningInk, tokens.warningBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.flagInk, tokens.flagBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.inputInk, tokens.inputBg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(tokens.activeRing, tokens.cardBg)).toBeGreaterThanOrEqual(3);
    }
  });

  it("isolates exam draft storage keys by custom duration and rejects mismatched configuredDurationSeconds (Sprint 7 TC-01)", () => {
    expect(getExamDraftScopeKey(null)).toBe("full");
    expect(getExamDraftScopeKey(null, 90)).toBe("full:duration-90");
    expect(getExamDraftScopeKey(2, 15)).toBe("passage-2:duration-15");

    const defaultKey = getExamDraftStorageKey("academic-full-test-01", null);
    const custom90Key = getExamDraftStorageKey("academic-full-test-01", null, 90);
    const passage2CustomKey = getExamDraftStorageKey("academic-full-test-01", 2, 15);
    expect(custom90Key).toBe(
      "ielts-studio-exam-draft-v1:academic-full-test-01:full:duration-90",
    );
    expect(defaultKey).not.toBe(custom90Key);
    expect(passage2CustomKey).toBe(
      "ielts-studio-exam-draft-v1:academic-full-test-01:passage-2:duration-15",
    );

    const draft90: ExamDraftPayload = {
      version: 1,
      testSlug: "academic-full-test-01",
      scopeKey: "full:duration-90",
      configuredDurationSeconds: 5400,
      answers: { 14: "i" },
      flaggedQuestions: [],
      highlights: [],
      remainingSeconds: 5100,
      activePassageNumber: 2,
      activeQuestionNumber: 14,
      updatedAt: "2026-11-28T10:00:00.000Z",
    };

    const raw = serializeExamDraft(draft90);
    const validParsed = parseExamDraft(raw, {
      testSlug: "academic-full-test-01",
      scopeKey: "full:duration-90",
      maxDurationSeconds: 5400,
      visiblePassages: samplePassages,
    });
    expect(validParsed).not.toBeNull();
    expect(validParsed!.remainingSeconds).toBe(5100);

    // Reject if configuredDurationSeconds differs from current context.maxDurationSeconds
    const mismatchedParsed = parseExamDraft(raw, {
      testSlug: "academic-full-test-01",
      scopeKey: "full:duration-90",
      maxDurationSeconds: 3600,
      visiblePassages: samplePassages,
    });
    expect(mismatchedParsed).toBeNull();
  });
});

