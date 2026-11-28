import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildQuestionTypeBreakdown,
  gradeQuestionGroups,
  type GradeableQuestionGroup,
} from "@/lib/grader";
import type {
  PassageParagraph,
  QuestionTypeValue,
  StudySessionDTO,
} from "@/lib/ielts-types";
import {
  formatCountUp,
  getStudySessionStorageKey,
  hasMeaningfulStudyDraftProgress,
  loadStudySessionDraft,
  parseStudySessionDraft,
  type StudySessionStoredState,
} from "@/lib/study-draft";
import {
  buildFullStudyParagraphs,
  extractRelevantParagraphsForGroup,
  getTrailingOmittedParagraphCount,
  type ExtractableStudyQuestion,
} from "@/lib/study-extractor";

interface SeedFileShape {
  slug: string;
  passages: Array<{
    passageNumber: number;
    paragraphs: PassageParagraph[];
    questionGroups: Array<{
      questionType: QuestionTypeValue;
      startQuestion: number;
      endQuestion: number;
      questions: Array<{
        questionNumber: number;
        evidenceQuote: string;
        evidenceParagraphLabel?: string | null;
      }>;
    }>;
  }>;
}

describe("Unit (TC-01 Sprint 8): study-extractor, grader helpers & study-draft", () => {
  it("extracts relevant paragraphs accurately across all 83 question groups in all 11 real test files", () => {
    const dataDir = path.resolve(process.cwd(), "data", "tests");
    const files = fs
      .readdirSync(dataDir)
      .filter((f) => f.endsWith(".json"))
      .sort();

    expect(files.length).toBeGreaterThanOrEqual(11);

    let totalGroups = 0;
    let reducedGroups = 0;
    let verifiedLabelledGroup = false;
    let verifiedUnlabelledGroup = false;

    for (const file of files) {
      const raw = fs.readFileSync(path.join(dataDir, file), "utf-8");
      const testData = JSON.parse(raw) as SeedFileShape;

      for (const passage of testData.passages) {
        const totalParagraphs = passage.paragraphs.length;
        expect(totalParagraphs).toBeGreaterThan(0);

        for (const group of passage.questionGroups) {
          totalGroups += 1;
          const extractableQuestions: ExtractableStudyQuestion[] =
            group.questions.map((q) => ({
              questionNumber: q.questionNumber,
              evidenceQuote: q.evidenceQuote,
              evidenceParagraphLabel: q.evidenceParagraphLabel ?? null,
            }));

          const excerpt = extractRelevantParagraphsForGroup(
            passage.paragraphs,
            extractableQuestions,
          );

          expect(excerpt.length).toBeGreaterThanOrEqual(1);
          expect(excerpt.length).toBeLessThanOrEqual(totalParagraphs);

          if (excerpt.length < totalParagraphs) {
            reducedGroups += 1;
          }

          // Strict ascending originalIndex & exact mathematical sum of omitted paragraphs
          let sumOmittedBefore = 0;
          for (let i = 0; i < excerpt.length; i += 1) {
            const para = excerpt[i];
            if (i > 0) {
              expect(para.originalIndex).toBeGreaterThan(
                excerpt[i - 1].originalIndex,
              );
              expect(para.omittedBeforeCount).toBe(
                para.originalIndex - excerpt[i - 1].originalIndex - 1,
              );
            } else {
              expect(para.omittedBeforeCount).toBe(para.originalIndex);
            }
            sumOmittedBefore += para.omittedBeforeCount;

            const orig = passage.paragraphs[para.originalIndex];
            expect(para.content).toBe(orig.content);
            if (orig.label?.trim()) {
              expect(para.label).toBe(orig.label.trim());
              verifiedLabelledGroup = true;
            } else {
              expect(para.label).toBe(`Đoạn ${para.originalIndex + 1}`);
              verifiedUnlabelledGroup = true;
            }
          }

          const trailingOmitted = getTrailingOmittedParagraphCount(
            excerpt,
            totalParagraphs,
          );
          expect(excerpt.length + sumOmittedBefore + trailingOmitted).toBe(
            totalParagraphs,
          );
        }
      }
    }

    expect(totalGroups).toBeGreaterThanOrEqual(83);
    expect(reducedGroups).toBeGreaterThanOrEqual(80);
    expect(verifiedLabelledGroup).toBe(true);
    expect(verifiedUnlabelledGroup).toBe(true);
  });

  it("falls back safely to all paragraphs with omittedBeforeCount=0 when 0 evidence matches", () => {
    const unlabelledParagraphs: PassageParagraph[] = [
      { content: "First paragraph about solar flares." },
      { content: "Second paragraph about magnetic fields." },
      { content: "Third paragraph about satellite shielding." },
    ];

    const fallback = extractRelevantParagraphsForGroup(unlabelledParagraphs, [
      {
        questionNumber: 1,
        evidenceQuote: "This quote definitely does not exist anywhere",
        evidenceParagraphLabel: null,
      },
    ]);

    expect(fallback).toHaveLength(3);
    expect(fallback.map((p) => p.originalIndex)).toEqual([0, 1, 2]);
    expect(fallback.map((p) => p.label)).toEqual([
      "Đoạn 1",
      "Đoạn 2",
      "Đoạn 3",
    ]);
    expect(fallback.every((p) => p.omittedBeforeCount === 0)).toBe(true);
    expect(getTrailingOmittedParagraphCount(fallback, 3)).toBe(0);

    // Empty paragraphs guard
    expect(extractRelevantParagraphsForGroup([], [])).toEqual([]);

    // Full passage builder preserves labels & 0 omitted counts
    const full = buildFullStudyParagraphs([
      { label: "A", content: "Para A" },
      { content: "Para 2" },
    ]);
    expect(full).toEqual([
      { originalIndex: 0, label: "A", content: "Para A", omittedBeforeCount: 0 },
      {
        originalIndex: 1,
        label: "Đoạn 2",
        content: "Para 2",
        omittedBeforeCount: 0,
      },
    ]);
  });

  it("reuses pure gradeQuestionGroups & buildQuestionTypeBreakdown consistently for wordLimit and MCQ_MULTI", () => {
    const groups: GradeableQuestionGroup[] = [
      {
        orderIndex: 0,
        questionType: "FILL_BLANK",
        startQuestion: 1,
        endQuestion: 2,
        wordLimit: 1,
        sharedOptions: null,
        multiSelectCount: null,
        questions: [
          {
            questionNumber: 1,
            prompt: "Q1",
            options: null,
            acceptedAnswers: ["paint"],
          },
          {
            questionNumber: 2,
            prompt: "Q2",
            options: null,
            acceptedAnswers: ["topspin"],
          },
        ],
      },
      {
        orderIndex: 1,
        questionType: "MCQ_MULTI",
        startQuestion: 3,
        endQuestion: 4,
        wordLimit: null,
        sharedOptions: [
          { key: "A", text: "Alpha" },
          { key: "B", text: "Beta" },
          { key: "C", text: "Gamma" },
        ],
        multiSelectCount: 2,
        questions: [
          {
            questionNumber: 3,
            prompt: "Q3",
            options: null,
            acceptedAnswers: ["A", "C"],
          },
          {
            questionNumber: 4,
            prompt: "Q4",
            options: null,
            acceptedAnswers: ["A", "C"],
          },
        ],
      },
    ];

    const details = gradeQuestionGroups(
      1,
      groups,
      {
        "1": "  PAINT ",
        "2": "heavy topspin", // exceeds wordLimit=1
        "3": "C",
        "4": "A", // reversed order -> both credited
      },
      new Set([2]),
    );

    expect(details[0].status).toBe("CORRECT");
    expect(details[1].status).toBe("INCORRECT");
    expect(details[1].exceededWordLimit).toBe(true);
    expect(details[1].isFlagged).toBe(true);
    expect(details[2].status).toBe("CORRECT");
    expect(details[3].status).toBe("CORRECT");
    expect(details[2].groupAcceptedAnswers).toEqual(["A", "C"]);

    const breakdown = buildQuestionTypeBreakdown(details);
    expect(breakdown).toHaveLength(2);
    expect(breakdown[0]).toMatchObject({
      questionType: "FILL_BLANK",
      correctCount: 1,
      incorrectCount: 1,
      accuracyPercent: 50,
    });
    expect(breakdown[1]).toMatchObject({
      questionType: "MCQ_MULTI",
      correctCount: 2,
      accuracyPercent: 100,
    });
  });

  it("formats count-up timer properly including >= 60 minutes and hidden state", () => {
    expect(formatCountUp(0)).toBe("00:00");
    expect(formatCountUp(65)).toBe("01:05");
    expect(formatCountUp(3665)).toBe("61:05");
    expect(formatCountUp(-10)).toBe("00:00");
    expect(formatCountUp(Number.NaN)).toBe("00:00");
    expect(formatCountUp(125, false)).toBe("Đã ẩn");
  });

  it("validates, isolates by unitId, clamps highlights/grades & detects meaningful progress in study-draft", () => {
    const mockSession: StudySessionDTO = {
      mode: "groups",
      unitIds: ["unit-a", "unit-b"],
      totalQuestions: 2,
      units: [
        {
          unitId: "unit-a",
          unitType: "group",
          testId: "t1",
          testSlug: "test-1",
          testTitle: "Test 1",
          testSource: "Src",
          testTopic: "Topic",
          passageId: "p1",
          passageNumber: 1,
          passageTitle: "Passage 1",
          passageSubtitle: null,
          isExcerpt: true,
          totalParagraphCount: 5,
          relevantParagraphCount: 2,
          paragraphs: [
            {
              originalIndex: 0,
              label: "A",
              content: "Hello world 12345",
              omittedBeforeCount: 0,
            },
            {
              originalIndex: 3,
              label: "D",
              content: "Second excerpt paragraph.",
              omittedBeforeCount: 2,
            },
          ],
          startQuestion: 1,
          endQuestion: 1,
          questionCount: 1,
          questionGroups: [
            {
              id: "unit-a",
              orderIndex: 0,
              questionType: "TFNG",
              startQuestion: 1,
              endQuestion: 1,
              instruction: "Choose",
              wordLimit: null,
              wordLimitLabel: null,
              sharedOptions: null,
              groupBody: null,
              multiSelectCount: null,
              questions: [
                { id: "qa1", questionNumber: 1, prompt: "P1", options: null },
              ],
            },
          ],
        },
        {
          unitId: "unit-b",
          unitType: "group",
          testId: "t2",
          testSlug: "test-2",
          testTitle: "Test 2",
          testSource: "Src",
          testTopic: "Topic",
          passageId: "p2",
          passageNumber: 1,
          passageTitle: "Passage 2",
          passageSubtitle: null,
          isExcerpt: true,
          totalParagraphCount: 4,
          relevantParagraphCount: 1,
          paragraphs: [
            {
              originalIndex: 1,
              label: "B",
              content: "Unit B text",
              omittedBeforeCount: 1,
            },
          ],
          startQuestion: 1,
          endQuestion: 1,
          questionCount: 1,
          questionGroups: [
            {
              id: "unit-b",
              orderIndex: 0,
              questionType: "TFNG",
              startQuestion: 1,
              endQuestion: 1,
              instruction: "Choose",
              wordLimit: null,
              wordLimitLabel: null,
              sharedOptions: null,
              groupBody: null,
              multiSelectCount: null,
              questions: [
                { id: "qb1", questionNumber: 1, prompt: "P2", options: null },
              ],
            },
          ],
        },
      ],
    };

    const key = getStudySessionStorageKey(
      mockSession.mode,
      mockSession.unitIds,
    );
    expect(key).toBe("ielts-studio-study-session-v1:groups:unit-a,unit-b");

    // Elapsed seconds alone is NOT meaningful progress
    const idleDraft: StudySessionStoredState = {
      version: 1,
      mode: "groups",
      unitIds: ["unit-a", "unit-b"],
      answersByUnit: {},
      flaggedByUnit: {},
      highlightsByUnit: {},
      elapsedSeconds: 42,
      activeUnitId: "unit-a",
      activeQuestionByUnit: { "unit-a": 1, "unit-b": 1 },
      gradesByUnit: {},
      updatedAt: new Date().toISOString(),
    };
    expect(hasMeaningfulStudyDraftProgress(idleDraft)).toBe(false);

    // Parse draft with out-of-bounds highlight, unknown unit/question, bad grade, and valid data
    const noisyRaw = JSON.stringify({
      version: 1,
      mode: "groups",
      unitIds: ["unit-a", "unit-b"],
      answersByUnit: {
        "unit-a": { "1": "TRUE", "99": "NOISE" },
        "unit-b": { "1": "FALSE" },
        "unknown-unit": { "1": "DROP" },
      },
      flaggedByUnit: {
        "unit-a": [1, 1, 999],
      },
      highlightsByUnit: {
        "unit-a": [
          {
            id: "hl-ok",
            paragraphIndex: 0,
            startOffset: 0,
            endOffset: 999, // clamped to 17
            color: "yellow",
          },
          {
            id: "hl-ok", // duplicate id -> dropped
            paragraphIndex: 0,
            startOffset: 0,
            endOffset: 5,
            color: "mint",
          },
          {
            id: "hl-oob",
            paragraphIndex: 2, // >= 2 -> dropped
            startOffset: 0,
            endOffset: 5,
            color: "rose",
          },
        ],
      },
      gradesByUnit: {
        "unit-a": {
          unitId: "unit-a",
          score: 1,
          totalQuestions: 1,
          correctCount: 1,
          incorrectCount: 0,
          unansweredCount: 0,
          flaggedCount: 0,
          accuracyPercent: 100,
          questionTypeBreakdown: [],
          questions: [
            {
              questionNumber: 1,
              passageNumber: 1,
              questionType: "TFNG",
              status: "CORRECT",
              acceptedAnswers: ["TRUE"],
              explanation: "Valid",
              evidenceQuote: "Hello",
              locatedEvidence: {
                questionNumber: 1,
                passageNumber: 1,
                paragraphIndex: 99, // out of bounds -> whole grade entry dropped!
                paragraphLabel: null,
                startOffset: 0,
                endOffset: 5,
                found: true,
              },
            },
          ],
          sanitizedHighlights: [],
        },
      },
      elapsedSeconds: 83.9,
      activeUnitId: "unit-b",
      activeQuestionByUnit: { "unit-a": 999, "unit-b": 1 },
    });

    const parsed = parseStudySessionDraft(noisyRaw, mockSession);
    expect(parsed).not.toBeNull();
    expect(parsed?.answersByUnit).toEqual({
      "unit-a": { 1: "TRUE" },
      "unit-b": { 1: "FALSE" },
    });
    expect(parsed?.flaggedByUnit).toEqual({ "unit-a": [1] });
    expect(parsed?.highlightsByUnit["unit-a"]).toEqual([
      {
        id: "hl-ok",
        paragraphIndex: 0,
        startOffset: 0,
        endOffset: 17,
        color: "yellow",
      },
    ]);
    // Out-of-bounds locatedEvidence caused corrupt unit-a grade to be rejected safely
    expect(parsed?.gradesByUnit).toEqual({});
    expect(parsed?.elapsedSeconds).toBe(83);
    expect(parsed?.activeUnitId).toBe("unit-b");
    expect(parsed?.activeQuestionByUnit).toEqual({ "unit-a": 1, "unit-b": 1 });
    expect(hasMeaningfulStudyDraftProgress(parsed!)).toBe(true);

    // Mismatched unitIds order -> null, and loadStudySessionDraft auto-cleans corrupt JSON
    const removedKeys: string[] = [];
    const fakeStorage = {
      getItem: () => "{corrupt-json",
      removeItem: (k: string) => {
        removedKeys.push(k);
      },
    };
    expect(loadStudySessionDraft(fakeStorage, key, mockSession)).toBeNull();
    expect(removedKeys).toEqual([key]);
  });
});
