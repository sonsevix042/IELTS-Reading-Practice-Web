import { computeAccuracyPercent } from "./grader";
import {
  QUESTION_TYPE_META,
  type BandTrendPointDTO,
  type CumulativeQuestionTypeStatDTO,
  type HistoryAnalyticsDTO,
  type HistoryAttemptSummaryDTO,
  type HistorySortOption,
  type QuestionTypeValue,
  type TestModeValue,
} from "./ielts-types";

export interface HistoryFilterQuery {
  mode: "ALL" | TestModeValue;
  q: string;
  sort: HistorySortOption;
}

interface CumulativeBucket {
  questionType: QuestionTypeValue;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  attemptsCount: number;
}

/**
 * Chuyển chuỗi ISO thời gian nộp bài sang milliseconds an toàn (tránh NaN khi sort).
 */
export function toTimestampMs(submittedAt: string): number {
  if (typeof submittedAt !== "string" || submittedAt.trim().length === 0) {
    return 0;
  }
  const ms = Date.parse(submittedAt);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Tổng hợp chỉ số tiến độ cá nhân, chuỗi Band Score theo thời gian
 * và bảng phân tích điểm mạnh - điểm yếu tích lũy theo dạng câu hỏi.
 */
export function computeHistoryAnalytics(
  attempts: readonly HistoryAttemptSummaryDTO[],
): HistoryAnalyticsDTO {
  if (attempts.length === 0) {
    return {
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
    };
  }

  let fullTestCount = 0;
  let singlePassageCount = 0;
  let officialBandCount = 0;
  let estimatedBandCount = 0;
  let sumBand = 0;
  let sumAccuracy = 0;
  let highestBandScore = Number.NEGATIVE_INFINITY;
  let highestOfficialBandScore: number | null = null;

  const typeBuckets = new Map<QuestionTypeValue, CumulativeBucket>();

  for (const attempt of attempts) {
    const safeBand = Number.isFinite(attempt.bandScore) ? attempt.bandScore : 0;
    const safeAcc = Number.isFinite(attempt.accuracyPercent)
      ? attempt.accuracyPercent
      : 0;

    if (attempt.attemptMode === "FULL_TEST") {
      fullTestCount += 1;
    } else {
      singlePassageCount += 1;
    }

    if (attempt.isEstimatedBand) {
      estimatedBandCount += 1;
    } else {
      officialBandCount += 1;
      highestOfficialBandScore =
        highestOfficialBandScore === null
          ? safeBand
          : Math.max(highestOfficialBandScore, safeBand);
    }

    sumBand += safeBand;
    sumAccuracy += safeAcc;
    highestBandScore = Math.max(highestBandScore, safeBand);

    const seenInAttempt = new Set<QuestionTypeValue>();
    for (const item of attempt.questionTypeBreakdown) {
      if (!item || !(item.questionType in QUESTION_TYPE_META)) {
        continue;
      }
      if (!Number.isFinite(item.totalQuestions) || item.totalQuestions <= 0) {
        continue;
      }

      let bucket = typeBuckets.get(item.questionType);
      if (!bucket) {
        bucket = {
          questionType: item.questionType,
          totalQuestions: 0,
          correctCount: 0,
          incorrectCount: 0,
          unansweredCount: 0,
          attemptsCount: 0,
        };
        typeBuckets.set(item.questionType, bucket);
      }

      bucket.totalQuestions += Math.max(0, Math.trunc(item.totalQuestions));
      bucket.correctCount += Math.max(0, Math.trunc(item.correctCount));
      bucket.incorrectCount += Math.max(0, Math.trunc(item.incorrectCount));
      bucket.unansweredCount += Math.max(0, Math.trunc(item.unansweredCount));

      if (!seenInAttempt.has(item.questionType)) {
        seenInAttempt.add(item.questionType);
        bucket.attemptsCount += 1;
      }
    }
  }

  const totalCompletedCount = attempts.length;
  const averageBandScore = Math.round((sumBand / totalCompletedCount) * 10) / 10;
  const averageAccuracyPercent =
    Math.round((sumAccuracy / totalCompletedCount) * 10) / 10;

  const bandTrend: BandTrendPointDTO[] = [...attempts]
    .sort((a, b) => {
      const timeDiff =
        toTimestampMs(a.submittedAt) - toTimestampMs(b.submittedAt);
      if (timeDiff !== 0) return timeDiff;
      return a.attemptId.localeCompare(b.attemptId);
    })
    .map((attempt, idx) => ({
      attemptId: attempt.attemptId,
      index: idx + 1,
      testSlug: attempt.testSlug,
      testTitle: attempt.testTitle,
      attemptMode: attempt.attemptMode,
      passageNumber: attempt.passageNumber,
      bandScore: attempt.bandScore,
      isEstimatedBand: attempt.isEstimatedBand,
      score: attempt.score,
      totalQuestions: attempt.totalQuestions,
      accuracyPercent: attempt.accuracyPercent,
      submittedAt: attempt.submittedAt,
      submittedAtFormatted: attempt.submittedAtFormatted,
    }));

  const rawTypeStats = Array.from(typeBuckets.values())
    .map((bucket) => {
      const meta = QUESTION_TYPE_META[bucket.questionType];
      return {
        questionType: bucket.questionType,
        label: meta.label,
        shortLabel: meta.shortLabel,
        categoryVi: meta.categoryVi,
        totalQuestions: bucket.totalQuestions,
        correctCount: bucket.correctCount,
        incorrectCount: bucket.incorrectCount,
        unansweredCount: bucket.unansweredCount,
        attemptsCount: bucket.attemptsCount,
        accuracyPercent: computeAccuracyPercent(
          bucket.correctCount,
          bucket.totalQuestions,
        ),
      };
    })
    .sort((a, b) => {
      if (a.accuracyPercent !== b.accuracyPercent) {
        return a.accuracyPercent - b.accuracyPercent;
      }
      const aMissed = a.incorrectCount + a.unansweredCount;
      const bMissed = b.incorrectCount + b.unansweredCount;
      if (bMissed !== aMissed) {
        return bMissed - aMissed;
      }
      if (b.totalQuestions !== a.totalQuestions) {
        return b.totalQuestions - a.totalQuestions;
      }
      return a.questionType.localeCompare(b.questionType);
    });

  const imperfectStats = rawTypeStats.filter(
    (item) => item.accuracyPercent < 100,
  );
  const weakestAccuracy =
    imperfectStats.length > 0
      ? Math.min(...imperfectStats.map((item) => item.accuracyPercent))
      : null;

  const cumulativeQuestionTypeStats: CumulativeQuestionTypeStatDTO[] =
    rawTypeStats.map((item) => ({
      ...item,
      isWeakest:
        weakestAccuracy !== null && item.accuracyPercent === weakestAccuracy,
      needsImprovement: item.accuracyPercent < 100,
    }));

  const weakestQuestionTypes = cumulativeQuestionTypeStats
    .filter((item) => item.isWeakest)
    .map((item) => item.questionType);

  return {
    totalCompletedCount,
    fullTestCount,
    singlePassageCount,
    officialBandCount,
    estimatedBandCount,
    averageBandScore,
    highestBandScore: Number.isFinite(highestBandScore)
      ? highestBandScore
      : null,
    highestOfficialBandScore,
    averageAccuracyPercent,
    weakestAccuracy,
    weakestQuestionTypes,
    bandTrend,
    cumulativeQuestionTypeStats,
  };
}

/**
 * Lọc danh sách lịch sử làm bài theo chế độ, từ khóa và sắp xếp xác định.
 */
export function filterAndSortHistoryAttempts(
  attempts: readonly HistoryAttemptSummaryDTO[],
  query: HistoryFilterQuery,
): HistoryAttemptSummaryDTO[] {
  const searchLower = query.q.trim().toLowerCase();

  const filtered = attempts.filter((item) => {
    if (query.mode !== "ALL" && item.attemptMode !== query.mode) {
      return false;
    }
    if (searchLower) {
      const haystack =
        `${item.testTitle} ${item.testSource} ${item.testTopic}`.toLowerCase();
      if (!haystack.includes(searchLower)) {
        return false;
      }
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (query.sort === "oldest") {
      const timeDiff =
        toTimestampMs(a.submittedAt) - toTimestampMs(b.submittedAt);
      if (timeDiff !== 0) return timeDiff;
      return a.attemptId.localeCompare(b.attemptId);
    }

    if (query.sort === "highest_band") {
      if (b.bandScore !== a.bandScore) {
        return b.bandScore - a.bandScore;
      }
      if (b.accuracyPercent !== a.accuracyPercent) {
        return b.accuracyPercent - a.accuracyPercent;
      }
      const timeDiff =
        toTimestampMs(b.submittedAt) - toTimestampMs(a.submittedAt);
      if (timeDiff !== 0) return timeDiff;
      return b.attemptId.localeCompare(a.attemptId);
    }

    if (query.sort === "highest_score") {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      if (b.accuracyPercent !== a.accuracyPercent) {
        return b.accuracyPercent - a.accuracyPercent;
      }
      if (b.bandScore !== a.bandScore) {
        return b.bandScore - a.bandScore;
      }
      const timeDiff =
        toTimestampMs(b.submittedAt) - toTimestampMs(a.submittedAt);
      if (timeDiff !== 0) return timeDiff;
      return b.attemptId.localeCompare(a.attemptId);
    }

    // Default: "newest"
    const timeDiff =
      toTimestampMs(b.submittedAt) - toTimestampMs(a.submittedAt);
    if (timeDiff !== 0) return timeDiff;
    return b.attemptId.localeCompare(a.attemptId);
  });
}