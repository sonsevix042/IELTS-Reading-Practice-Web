import { describe, expect, it } from "vitest";
import {
  computeHistoryAnalytics,
  filterAndSortHistoryAttempts,
  toTimestampMs,
} from "@/lib/history-analytics";
import {
  QUESTION_TYPE_META,
  type HistoryAttemptSummaryDTO,
  type QuestionTypeValue,
} from "@/lib/ielts-types";

function makeBreakdownItem(
  questionType: QuestionTypeValue,
  correctCount: number,
  totalQuestions: number,
  unansweredCount = 0,
) {
  const meta = QUESTION_TYPE_META[questionType];
  const incorrectCount = Math.max(
    0,
    totalQuestions - correctCount - unansweredCount,
  );
  return {
    questionType,
    label: meta.label,
    shortLabel: meta.shortLabel,
    categoryVi: meta.categoryVi,
    totalQuestions,
    correctCount,
    incorrectCount,
    unansweredCount,
    accuracyPercent:
      totalQuestions > 0
        ? Math.round((correctCount / totalQuestions) * 1000) / 10
        : 0,
  };
}

function makeAttempt(
  overrides: Partial<HistoryAttemptSummaryDTO>,
): HistoryAttemptSummaryDTO {
  return {
    attemptId: "att-1",
    testId: "test-1",
    testSlug: "ancient-obsidian-maritime-networks",
    testTitle: "Ancient Obsidian Maritime Networks",
    testSource: "IELTS Reading Practice Studio",
    testTopic: "Archaeology & Maritime History",
    testMode: "SINGLE_PASSAGE",
    attemptMode: "SINGLE_PASSAGE",
    passageNumber: null,
    submitReason: "MANUAL",
    score: 10,
    totalQuestions: 13,
    accuracyPercent: 76.9,
    bandScore: 7.0,
    isEstimatedBand: true,
    timeSpentSeconds: 900,
    defaultDurationSeconds: 1200,
    configuredDurationSeconds: 1200,
    isCustomDuration: false,
    submittedAt: "2026-11-28T08:00:00.000Z",
    submittedAtFormatted: "28/11/2026, 15:00:00",
    questionTypeBreakdown: [],
    ...overrides,
  };
}

describe("Unit: History Analytics & Filtering (Sprint 6 TC-01)", () => {
  it("handles 0 completed attempts safely with null aggregates and empty collections", () => {
    const analytics = computeHistoryAnalytics([]);
    expect(analytics).toEqual({
      totalCompletedCount: 0,
      fullTestCount: 0,
      singlePassageCount: 0,
      officialBandCount: 0,
      estimatedBandCount: 0,
      averageBandScore: null,
      highestBandScore: null,
      highestOfficialBandScore: null,
      averageAccuracyPercent: null,
      weakestAccuracy: null,
      weakestQuestionTypes: [],
      bandTrend: [],
      cumulativeQuestionTypeStats: [],
    });

    expect(
      filterAndSortHistoryAttempts([], {
        mode: "ALL",
        q: "",
        sort: "newest",
      }),
    ).toEqual([]);
  });

  it("handles 1 attempt including zero-score boundary (score=0, bandScore=0.0)", () => {
    const zeroAttempt = makeAttempt({
      attemptId: "att-zero",
      score: 0,
      totalQuestions: 13,
      accuracyPercent: 0,
      bandScore: 0.0,
      isEstimatedBand: true,
      questionTypeBreakdown: [makeBreakdownItem("TFNG", 0, 5, 3)],
    });

    const analytics = computeHistoryAnalytics([zeroAttempt]);
    expect(analytics.totalCompletedCount).toBe(1);
    expect(analytics.singlePassageCount).toBe(1);
    expect(analytics.fullTestCount).toBe(0);
    expect(analytics.estimatedBandCount).toBe(1);
    expect(analytics.officialBandCount).toBe(0);
    expect(analytics.averageBandScore).toBe(0);
    expect(analytics.highestBandScore).toBe(0);
    expect(analytics.highestOfficialBandScore).toBeNull();
    expect(analytics.averageAccuracyPercent).toBe(0);
    expect(analytics.weakestAccuracy).toBe(0);
    expect(analytics.weakestQuestionTypes).toEqual(["TFNG"]);
    expect(analytics.bandTrend).toHaveLength(1);
    expect(analytics.bandTrend[0].index).toBe(1);
    expect(analytics.bandTrend[0].bandScore).toBe(0);
    expect(analytics.bandTrend[0].isEstimatedBand).toBe(true);
  });

  it("aggregates mixed FULL_TEST and SINGLE_PASSAGE attempts, sorts bandTrend chronologically, and ranks weakest question types", () => {
    const a1 = makeAttempt({
      attemptId: "att-b",
      testSlug: "ancient-obsidian-maritime-networks",
      testTitle: "Ancient Obsidian Maritime Networks",
      testMode: "SINGLE_PASSAGE",
      attemptMode: "SINGLE_PASSAGE",
      score: 8,
      totalQuestions: 13,
      accuracyPercent: 61.5,
      bandScore: 6.0,
      isEstimatedBand: true,
      submittedAt: "2026-11-28T06:00:00.000Z",
      questionTypeBreakdown: [
        makeBreakdownItem("MATCHING_INFORMATION", 2, 5), // 40%
        makeBreakdownItem("SUMMARY_COMPLETION", 4, 4), // 100%
      ],
    });

    const a2 = makeAttempt({
      attemptId: "att-a",
      testSlug: "academic-full-test-01",
      testTitle: "Academic Full Test 01",
      testSource: "Cambridge Style Mock",
      testTopic: "Marine Biology & Urban Planning",
      testMode: "FULL_TEST",
      attemptMode: "FULL_TEST",
      score: 30,
      totalQuestions: 40,
      accuracyPercent: 75.0,
      bandScore: 7.0,
      isEstimatedBand: false,
      submittedAt: "2026-11-28T09:00:00.000Z",
      questionTypeBreakdown: [
        makeBreakdownItem("TFNG", 5, 6), // 83.3%
        makeBreakdownItem("MATCHING_HEADINGS", 1, 6), // 16.7%
        makeBreakdownItem("TFNG", 1, 2), // duplicate type in same attempt -> total 6/8 = 75%, attemptsCount = 1!
      ],
    });

    const a3 = makeAttempt({
      attemptId: "att-c",
      testSlug: "academic-full-test-01",
      testTitle: "Academic Full Test 01",
      testMode: "FULL_TEST",
      attemptMode: "SINGLE_PASSAGE",
      passageNumber: 2,
      score: 11,
      totalQuestions: 13,
      accuracyPercent: 84.6,
      bandScore: 7.5,
      isEstimatedBand: true,
      submittedAt: "2026-11-28T07:30:00.000Z",
      questionTypeBreakdown: [
        makeBreakdownItem("MATCHING_HEADINGS", 3, 6), // cumulative 4/12 = 33.3%
        makeBreakdownItem("MATCHING_INFORMATION", 2, 3), // cumulative 4/8 = 50.0%
      ],
    });

    const analytics = computeHistoryAnalytics([a2, a3, a1]);
    expect(analytics.totalCompletedCount).toBe(3);
    expect(analytics.fullTestCount).toBe(1);
    expect(analytics.singlePassageCount).toBe(2);
    expect(analytics.officialBandCount).toBe(1);
    expect(analytics.estimatedBandCount).toBe(2);
    // (6.0 + 7.0 + 7.5) / 3 = 6.833 -> 6.8
    expect(analytics.averageBandScore).toBe(6.8);
    expect(analytics.highestBandScore).toBe(7.5);
    expect(analytics.highestOfficialBandScore).toBe(7.0);
    // (61.5 + 75.0 + 84.6) / 3 = 73.7
    expect(analytics.averageAccuracyPercent).toBe(73.7);

    // Chronological trend: a1 (06:00) -> a3 (07:30) -> a2 (09:00)
    expect(analytics.bandTrend.map((p) => p.attemptId)).toEqual([
      "att-b",
      "att-c",
      "att-a",
    ]);
    expect(analytics.bandTrend.map((p) => p.index)).toEqual([1, 2, 3]);
    expect(analytics.bandTrend.map((p) => p.isEstimatedBand)).toEqual([
      true,
      true,
      false,
    ]);

    // Cumulative question types ranked weakest -> strongest
    expect(
      analytics.cumulativeQuestionTypeStats.map((s) => s.questionType),
    ).toEqual([
      "MATCHING_HEADINGS", // 4/12 = 33.3%
      "MATCHING_INFORMATION", // 4/8 = 50.0%
      "TFNG", // 6/8 = 75.0%
      "SUMMARY_COMPLETION", // 4/4 = 100.0%
    ]);

    const headings = analytics.cumulativeQuestionTypeStats[0];
    expect(headings.attemptsCount).toBe(2);
    expect(headings.accuracyPercent).toBe(33.3);
    expect(headings.isWeakest).toBe(true);
    expect(headings.needsImprovement).toBe(true);

    const tfng = analytics.cumulativeQuestionTypeStats[2];
    expect(tfng.attemptsCount).toBe(1); // counted once for attempt a2 despite 2 entries
    expect(tfng.accuracyPercent).toBe(75);
    expect(tfng.isWeakest).toBe(false);
    expect(tfng.needsImprovement).toBe(true);

    const summary = analytics.cumulativeQuestionTypeStats[3];
    expect(summary.isWeakest).toBe(false);
    expect(summary.needsImprovement).toBe(false);

    expect(analytics.weakestAccuracy).toBe(33.3);
    expect(analytics.weakestQuestionTypes).toEqual(["MATCHING_HEADINGS"]);
  });

  it("never marks any question type as weak when all cumulative accuracies are 100%", () => {
    const perfect = makeAttempt({
      attemptId: "att-perf",
      score: 13,
      totalQuestions: 13,
      accuracyPercent: 100,
      bandScore: 9.0,
      questionTypeBreakdown: [
        makeBreakdownItem("TFNG", 5, 5),
        makeBreakdownItem("FILL_BLANK", 4, 4),
        makeBreakdownItem("MCQ_SINGLE", 4, 4),
      ],
    });

    const analytics = computeHistoryAnalytics([perfect]);
    expect(analytics.weakestAccuracy).toBeNull();
    expect(analytics.weakestQuestionTypes).toEqual([]);
    for (const stat of analytics.cumulativeQuestionTypeStats) {
      expect(stat.accuracyPercent).toBe(100);
      expect(stat.isWeakest).toBe(false);
      expect(stat.needsImprovement).toBe(false);
    }
  });

  it("filters by mode/search and sorts deterministically across all 4 sort options and invalid timestamps", () => {
    expect(toTimestampMs("invalid-date")).toBe(0);
    expect(toTimestampMs("")).toBe(0);

    const attempts: HistoryAttemptSummaryDTO[] = [
      makeAttempt({
        attemptId: "att-1",
        testTitle: "Ancient Obsidian Maritime Networks",
        testSource: "Archive Journal",
        testTopic: "Archaeology",
        attemptMode: "SINGLE_PASSAGE",
        score: 13,
        totalQuestions: 13,
        accuracyPercent: 100,
        bandScore: 9.0,
        submittedAt: "2026-11-28T05:00:00.000Z",
      }),
      makeAttempt({
        attemptId: "att-2",
        testTitle: "Academic Full Test 01",
        testSource: "Cambridge Mock",
        testTopic: "Science",
        attemptMode: "FULL_TEST",
        score: 28,
        totalQuestions: 40,
        accuracyPercent: 70,
        bandScore: 6.5,
        isEstimatedBand: false,
        submittedAt: "2026-11-28T09:00:00.000Z",
      }),
      makeAttempt({
        attemptId: "att-3",
        testTitle: "Mycorrhizal Forest Communication",
        testSource: "Botany Press",
        testTopic: "Ecology",
        attemptMode: "SINGLE_PASSAGE",
        score: 11,
        totalQuestions: 14,
        accuracyPercent: 78.6,
        bandScore: 7.0,
        submittedAt: "2026-11-28T07:00:00.000Z",
      }),
      makeAttempt({
        attemptId: "att-bad-date",
        testTitle: "Legacy Row",
        testSource: "Botany Press",
        testTopic: "Ecology",
        attemptMode: "SINGLE_PASSAGE",
        score: 5,
        totalQuestions: 13,
        accuracyPercent: 38.5,
        bandScore: 4.5,
        submittedAt: "not-a-valid-date",
      }),
    ];

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "FULL_TEST",
        q: "",
        sort: "newest",
      }).map((a) => a.attemptId),
    ).toEqual(["att-2"]);

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "SINGLE_PASSAGE",
        q: "  botany ",
        sort: "newest",
      }).map((a) => a.attemptId),
    ).toEqual(["att-3", "att-bad-date"]);

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "ALL",
        q: "non-existent-keyword",
        sort: "newest",
      }),
    ).toEqual([]);

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "ALL",
        q: "",
        sort: "newest",
      }).map((a) => a.attemptId),
    ).toEqual(["att-2", "att-3", "att-1", "att-bad-date"]);

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "ALL",
        q: "",
        sort: "oldest",
      }).map((a) => a.attemptId),
    ).toEqual(["att-bad-date", "att-1", "att-3", "att-2"]);

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "ALL",
        q: "",
        sort: "highest_band",
      }).map((a) => a.attemptId),
    ).toEqual(["att-1", "att-3", "att-2", "att-bad-date"]);

    expect(
      filterAndSortHistoryAttempts(attempts, {
        mode: "ALL",
        q: "",
        sort: "highest_score",
      }).map((a) => a.attemptId),
    ).toEqual(["att-2", "att-1", "att-3", "att-bad-date"]);
  });
});