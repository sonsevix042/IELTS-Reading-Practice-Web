import { describe, expect, it } from "vitest";
import { countIeltsWords } from "@/lib/exam-questions";
import {
  calculateEstimatedBand,
  gradeTestAttempt,
  normalizeIeltsAnswer,
  scoreToIeltsBand,
  type GradeablePassage,
} from "@/lib/grader";
import type { QuestionTypeValue } from "@/lib/ielts-types";

function makeCompletionPassage(
  questionType: Extract<
    QuestionTypeValue,
    "FILL_BLANK" | "SUMMARY_COMPLETION" | "TABLE_COMPLETION" | "SHORT_ANSWER"
  >,
  wordLimit: number,
  acceptedAnswers: string[],
): GradeablePassage {
  return {
    passageNumber: 1,
    title: "Completion Test Passage",
    questionGroups: [
      {
        orderIndex: 1,
        questionType,
        startQuestion: 1,
        endQuestion: 1,
        wordLimit,
        sharedOptions: null,
        multiSelectCount: null,
        questions: [
          {
            questionNumber: 1,
            prompt: "Test completion prompt",
            options: null,
            acceptedAnswers,
          },
        ],
      },
    ],
  };
}

function makeMcqMultiPassage(): GradeablePassage {
  return {
    passageNumber: 2,
    title: "Hydrology Passage",
    questionGroups: [
      {
        orderIndex: 1,
        questionType: "MCQ_MULTI",
        startQuestion: 23,
        endQuestion: 24,
        wordLimit: null,
        sharedOptions: [
          { key: "A", text: "Option A" },
          { key: "B", text: "Option B" },
          { key: "C", text: "Option C" },
          { key: "D", text: "Option D" },
          { key: "E", text: "Option E" },
        ],
        multiSelectCount: 2,
        questions: [
          {
            questionNumber: 23,
            prompt: "Choose TWO letters (Q23)",
            options: null,
            acceptedAnswers: ["A"],
          },
          {
            questionNumber: 24,
            prompt: "Choose TWO letters (Q24)",
            options: null,
            acceptedAnswers: ["C"],
          },
        ],
      },
    ],
  };
}

describe("Unit: IELTS Academic Reading Grader (src/lib/grader.ts)", () => {
  it("normalizes whitespace, case, smart quotes, dashes while preserving %, ., -, '", () => {
    expect(normalizeIeltsAnswer("  Space Junk ")).toBe("space junk");
    expect(normalizeIeltsAnswer("  lUminous   bActeria \t ")).toBe(
      "luminous bacteria",
    );
    expect(normalizeIeltsAnswer("25%")).toBe("25%");
    expect(normalizeIeltsAnswer("3.5")).toBe("3.5");
    expect(normalizeIeltsAnswer("well-known")).toBe("well-known");
    expect(normalizeIeltsAnswer("counter–illumination")).toBe(
      "counter-illumination",
    );
    expect(normalizeIeltsAnswer("Bacteria’s")).toBe("bacteria's");
    expect(normalizeIeltsAnswer("“Space Junk”")).toBe('"space junk"');

    // Does NOT strip meaningful academic punctuation
    expect(normalizeIeltsAnswer("25%")).not.toBe("25");
    expect(normalizeIeltsAnswer("3.5")).not.toBe("35");
    expect(normalizeIeltsAnswer("well-known")).not.toBe("wellknown");
    expect(normalizeIeltsAnswer("Bacteria’s")).toBe(
      normalizeIeltsAnswer("bacteria's"),
    );

    // Consistency with countIeltsWords & wordLimit
    expect(countIeltsWords("25%")).toBe(1);
    expect(countIeltsWords("3.5")).toBe(1);
    expect(countIeltsWords("well-known")).toBe(1);
    expect(countIeltsWords("counter–illumination")).toBe(1);
    expect(countIeltsWords("Bacteria’s")).toBe(1);
  });

  it("matches multiple accepted variants (UK/US spelling, optional article, numeric/word equivalents)", () => {
    const passage: GradeablePassage = {
      passageNumber: 1,
      title: "Variants",
      questionGroups: [
        {
          orderIndex: 1,
          questionType: "FILL_BLANK",
          startQuestion: 1,
          endQuestion: 2,
          wordLimit: 3,
          sharedOptions: null,
          multiSelectCount: null,
          questions: [
            {
              questionNumber: 1,
              prompt: "The ____ changed rapidly.",
              options: null,
              acceptedAnswers: ["colour", "color", "the colour"],
            },
            {
              questionNumber: 2,
              prompt: "How long did it last?",
              options: null,
              acceptedAnswers: ["ten minutes", "10 minutes"],
            },
          ],
        },
      ],
    };

    for (const q1Input of ["colour", " COLOR ", "  The   Colour "]) {
      const res = gradeTestAttempt({
        attemptMode: "SINGLE_PASSAGE",
        passageNumber: null,
        visiblePassages: [passage],
        answers: { "1": q1Input, "2": "10 minutes" },
        flaggedQuestions: [],
      });
      expect(res.score).toBe(2);
      expect(res.questions[0].isCorrect).toBe(true);
      expect(res.questions[1].isCorrect).toBe(true);
    }
  });

  it("enforces strict wordLimit across all 4 completion types even when matching words appear", () => {
    const types: Array<
      "FILL_BLANK" | "SUMMARY_COMPLETION" | "TABLE_COMPLETION" | "SHORT_ANSWER"
    > = [
      "FILL_BLANK",
      "SUMMARY_COMPLETION",
      "TABLE_COMPLETION",
      "SHORT_ANSWER",
    ];

    for (const qType of types) {
      const passage = makeCompletionPassage(qType, 2, [
        "luminous bacteria",
        "counter-illumination",
      ]);

      // Exceeds wordLimit (3 > 2) -> MUST be INCORRECT
      const overRes = gradeTestAttempt({
        attemptMode: "SINGLE_PASSAGE",
        passageNumber: null,
        visiblePassages: [passage],
        answers: { "1": "very luminous bacteria" },
        flaggedQuestions: [],
      });
      expect(overRes.score).toBe(0);
      expect(overRes.questions[0].status).toBe("INCORRECT");
      expect(overRes.questions[0].isCorrect).toBe(false);
      expect(overRes.questions[0].exceededWordLimit).toBe(true);
      expect(overRes.questions[0].wordCount).toBe(3);

      // Hyphenated en-dash counts as 1 word <= 2 -> CORRECT
      const okRes = gradeTestAttempt({
        attemptMode: "SINGLE_PASSAGE",
        passageNumber: null,
        visiblePassages: [passage],
        answers: { "1": "  Counter–Illumination " },
        flaggedQuestions: [],
      });
      expect(okRes.score).toBe(1);
      expect(okRes.questions[0].isCorrect).toBe(true);
      expect(okRes.questions[0].exceededWordLimit).toBe(false);
      expect(okRes.questions[0].wordCount).toBe(1);
    }
  });

  it("keeps TFNG and YNNG strictly distinct while case-insensitive", () => {
    const passage: GradeablePassage = {
      passageNumber: 1,
      title: "Selection strictness",
      questionGroups: [
        {
          orderIndex: 1,
          questionType: "TFNG",
          startQuestion: 1,
          endQuestion: 1,
          wordLimit: null,
          sharedOptions: null,
          multiSelectCount: null,
          questions: [
            {
              questionNumber: 1,
              prompt: "TFNG statement",
              options: null,
              acceptedAnswers: ["TRUE"],
            },
          ],
        },
        {
          orderIndex: 2,
          questionType: "YNNG",
          startQuestion: 2,
          endQuestion: 2,
          wordLimit: null,
          sharedOptions: null,
          multiSelectCount: null,
          questions: [
            {
              questionNumber: 2,
              prompt: "YNNG statement",
              options: null,
              acceptedAnswers: ["YES"],
            },
          ],
        },
      ],
    };

    const wrongCross = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: null,
      visiblePassages: [passage],
      answers: { "1": "YES", "2": "TRUE" },
      flaggedQuestions: [],
    });
    expect(wrongCross.score).toBe(0);

    const validCaseInsensitive = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: null,
      visiblePassages: [passage],
      answers: { "1": "true", "2": " yes " },
      flaggedQuestions: [],
    });
    expect(validCaseInsensitive.score).toBe(2);
  });

  it("grades MCQ_MULTI independently without order sensitivity and prevents duplicate scoring", () => {
    const passage = makeMcqMultiPassage();

    // Canonical ["A", "C"] -> 2/2
    const exact = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "A", "24": "C" },
      flaggedQuestions: [],
    });
    expect(exact.score).toBe(2);
    expect(exact.questions[0].groupAcceptedAnswers).toEqual(["A", "C"]);
    expect(exact.questions[1].groupAcceptedAnswers).toEqual(["A", "C"]);

    // Reversed ["C", "A"] -> 2/2
    const reversed = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "C", "24": "A" },
      flaggedQuestions: [],
    });
    expect(reversed.score).toBe(2);
    expect(reversed.questions.map((q) => q.status)).toEqual([
      "CORRECT",
      "CORRECT",
    ]);

    // 1 right + 1 wrong (both orders: C/E and E/C) -> 1/2
    const partial1 = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "C", "24": "E" },
      flaggedQuestions: [],
    });
    expect(partial1.score).toBe(1);
    expect(partial1.questions.map((q) => q.status)).toEqual([
      "CORRECT",
      "INCORRECT",
    ]);

    const partial2 = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "E", "24": "C" },
      flaggedQuestions: [],
    });
    expect(partial2.score).toBe(1);
    expect(partial2.questions.map((q) => q.status)).toEqual([
      "INCORRECT",
      "CORRECT",
    ]);

    // Single selection ["C", ""] -> 1/2 (1 CORRECT, 1 UNANSWERED)
    const singleSel = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "c" },
      flaggedQuestions: [],
    });
    expect(singleSel.score).toBe(1);
    expect(singleSel.questions.map((q) => q.status)).toEqual([
      "CORRECT",
      "UNANSWERED",
    ]);

    // Duplicate selection ["C", "C"] -> anti-duplicate awards ONLY 1/2
    const duplicate = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "C", "24": "C" },
      flaggedQuestions: [],
    });
    expect(duplicate.score).toBe(1);
    expect(duplicate.questions.map((q) => q.status)).toEqual([
      "CORRECT",
      "INCORRECT",
    ]);

    // Both wrong ["B", "D"] -> 0/2
    const bothWrong = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: { "23": "B", "24": "D" },
      flaggedQuestions: [],
    });
    expect(bothWrong.score).toBe(0);
    expect(bothWrong.questions.map((q) => q.status)).toEqual([
      "INCORRECT",
      "INCORRECT",
    ]);

    // Unanswered -> 0/2
    const blank = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage],
      answers: {},
      flaggedQuestions: [],
    });
    expect(blank.score).toBe(0);
    expect(blank.questions.map((q) => q.status)).toEqual([
      "UNANSWERED",
      "UNANSWERED",
    ]);
  });

  it("maps the full 0..40 IELTS Academic Reading Band Score table accurately", () => {
    const expectedBands: Record<number, number> = {
      0: 0.0,
      1: 1.0,
      2: 1.5,
      3: 2.0,
      4: 2.5,
      5: 2.5,
      6: 3.0,
      7: 3.0,
      8: 3.5,
      9: 3.5,
      10: 4.0,
      11: 4.0,
      12: 4.0,
      13: 4.5,
      14: 4.5,
      15: 5.0,
      16: 5.0,
      17: 5.0,
      18: 5.0,
      19: 5.5,
      20: 5.5,
      21: 5.5,
      22: 5.5,
      23: 6.0,
      24: 6.0,
      25: 6.0,
      26: 6.0,
      27: 6.5,
      28: 6.5,
      29: 6.5,
      30: 7.0,
      31: 7.0,
      32: 7.0,
      33: 7.5,
      34: 7.5,
      35: 8.0,
      36: 8.0,
      37: 8.5,
      38: 8.5,
      39: 9.0,
      40: 9.0,
    };

    for (let s = 0; s <= 40; s += 1) {
      expect(scoreToIeltsBand(s)).toBe(expectedBands[s]);
    }
    expect(scoreToIeltsBand(-3)).toBe(0.0);
    expect(scoreToIeltsBand(45)).toBe(9.0);
    expect(scoreToIeltsBand(Number.NaN)).toBe(0.0);
  });

  it("computes transparent Estimated Band for 13-question and 14-question Single Passages", () => {
    expect(calculateEstimatedBand(0, 13)).toEqual({
      bandScore: 0.0,
      equivalentScore40: 0,
    });
    expect(calculateEstimatedBand(6, 13)).toEqual({
      bandScore: 5.0,
      equivalentScore40: 18,
    });
    expect(calculateEstimatedBand(10, 13)).toEqual({
      bandScore: 7.0,
      equivalentScore40: 31,
    });
    expect(calculateEstimatedBand(13, 13)).toEqual({
      bandScore: 9.0,
      equivalentScore40: 40,
    });

    expect(calculateEstimatedBand(0, 14)).toEqual({
      bandScore: 0.0,
      equivalentScore40: 0,
    });
    expect(calculateEstimatedBand(11, 14)).toEqual({
      bandScore: 7.0,
      equivalentScore40: 31,
    });
    expect(calculateEstimatedBand(14, 14)).toEqual({
      bandScore: 9.0,
      equivalentScore40: 40,
    });
  });

  it("grades only visiblePassages and computes exact passageBreakdown & questionTypeBreakdown", () => {
    const passage2Only: GradeablePassage = {
      passageNumber: 2,
      title: "Passage Two Title",
      questionGroups: [
        {
          orderIndex: 1,
          questionType: "MATCHING_HEADINGS",
          startQuestion: 14,
          endQuestion: 15,
          wordLimit: null,
          sharedOptions: [
            { key: "i", text: "H1" },
            { key: "ii", text: "H2" },
          ],
          multiSelectCount: null,
          questions: [
            {
              questionNumber: 14,
              prompt: "Paragraph A",
              options: null,
              acceptedAnswers: ["ii"],
            },
            {
              questionNumber: 15,
              prompt: "Paragraph B",
              options: null,
              acceptedAnswers: ["i"],
            },
          ],
        },
        {
          orderIndex: 2,
          questionType: "FILL_BLANK",
          startQuestion: 16,
          endQuestion: 16,
          wordLimit: 2,
          sharedOptions: null,
          multiSelectCount: null,
          questions: [
            {
              questionNumber: 16,
              prompt: "Single gap",
              options: null,
              acceptedAnswers: ["hybrid engineering"],
            },
          ],
        },
      ],
    };

    const result = gradeTestAttempt({
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      visiblePassages: [passage2Only],
      // Includes extraneous Q1 & flagged Q1 outside visiblePassages -> MUST be ignored
      answers: {
        "1": "TRUE",
        "14": "ii",
        "15": "ii",
        "16": "   ",
      },
      flaggedQuestions: [1, 15],
    });

    expect(result.totalQuestions).toBe(3);
    expect(result.score).toBe(1);
    expect(result.correctCount).toBe(1);
    expect(result.incorrectCount).toBe(1);
    expect(result.unansweredCount).toBe(1);
    expect(result.flaggedCount).toBe(1);
    expect(result.isEstimatedBand).toBe(true);
    expect(result.accuracyPercent).toBe(33.3);
    expect(result.questions.map((q) => q.questionNumber)).toEqual([14, 15, 16]);

    expect(result.passageBreakdown).toEqual([
      {
        passageNumber: 2,
        passageTitle: "Passage Two Title",
        startQuestion: 14,
        endQuestion: 16,
        totalQuestions: 3,
        correctCount: 1,
        incorrectCount: 1,
        unansweredCount: 1,
        accuracyPercent: 33.3,
      },
    ]);

    expect(result.questionTypeBreakdown).toHaveLength(2);
    expect(result.questionTypeBreakdown[0]).toMatchObject({
      questionType: "MATCHING_HEADINGS",
      totalQuestions: 2,
      correctCount: 1,
      incorrectCount: 1,
      unansweredCount: 0,
      accuracyPercent: 50,
    });
    expect(result.questionTypeBreakdown[1]).toMatchObject({
      questionType: "FILL_BLANK",
      totalQuestions: 1,
      correctCount: 0,
      incorrectCount: 0,
      unansweredCount: 1,
      accuracyPercent: 0,
    });
  });
});
