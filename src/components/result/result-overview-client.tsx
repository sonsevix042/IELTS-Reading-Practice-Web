"use client";

import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  BookOpenCheck,
  CheckCircle2,
  Clock,
  Flag,
  HelpCircle,
  MapPin,
  RotateCcw,
  Target,
  XCircle,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useStudioChromeLayout } from "@/components/studio-chrome";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import {
  buildPracticeHref,
  formatCountdown,
  getDefaultDurationSeconds,
} from "@/lib/exam-timer";
import {
  QUESTION_TYPE_META,
  type AttemptResultDTO,
  type QuestionGradingStatus,
} from "@/lib/ielts-types";
import { cn } from "@/lib/utils";
import {
  ReviewSplitWorkspace,
  type ReviewJumpRequest,
} from "./review-split-workspace";

type AnswerFilter = "ALL" | "INCORRECT" | "UNANSWERED" | "FLAGGED";
export type ResultViewMode = "overview" | "review";

interface ResultOverviewClientProps {
  result: AttemptResultDTO;
  initialViewMode?: ResultViewMode;
}

function getAccuracyTone(percent: number): {
  barColor: string;
  badgeVariant: "emerald" | "teal" | "amber" | "burgundy";
} {
  if (percent >= 75) {
    return { barColor: "#136F46", badgeVariant: "emerald" };
  }
  if (percent >= 50) {
    return { barColor: "#0F5C5C", badgeVariant: "teal" };
  }
  if (percent >= 25) {
    return { barColor: "#B45309", badgeVariant: "amber" };
  }
  return { barColor: "#8C2D38", badgeVariant: "burgundy" };
}

function renderStatusBadge(status: QuestionGradingStatus, qNum: number) {
  if (status === "CORRECT") {
    return (
      <Badge
        variant="emerald"
        data-testid={`result-status-badge-${qNum}`}
        className="font-semibold"
      >
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Đúng</span>
      </Badge>
    );
  }
  if (status === "INCORRECT") {
    return (
      <Badge
        variant="burgundy"
        data-testid={`result-status-badge-${qNum}`}
        className="font-semibold"
      >
        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Sai</span>
      </Badge>
    );
  }
  return (
    <Badge
      variant="neutral"
      data-testid={`result-status-badge-${qNum}`}
      className="font-semibold"
    >
      <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      <span>Bỏ trống</span>
    </Badge>
  );
}

export function ResultOverviewClient({
  result,
  initialViewMode = "overview",
}: ResultOverviewClientProps) {
  const [activeFilter, setActiveFilter] = useState<AnswerFilter>("ALL");
  const [viewMode, setViewMode] = useState<ResultViewMode>(initialViewMode);
  const [jumpRequest, setJumpRequest] = useState<ReviewJumpRequest | null>(
    null,
  );
  const jumpNonceRef = useRef(0);
  const { setFullViewportMode } = useStudioChromeLayout();

  useLayoutEffect(() => {
    setFullViewportMode(viewMode === "review");
  }, [viewMode, setFullViewportMode]);

  useEffect(() => {
    return () => {
      setFullViewportMode(false);
    };
  }, [setFullViewportMode]);

  const syncViewQueryParam = useCallback((nextMode: ResultViewMode) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (nextMode === "review") {
      url.searchParams.set("view", "review");
    } else {
      url.searchParams.delete("view");
    }
    window.history.replaceState(
      null,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, []);

  const handleSwitchViewMode = useCallback(
    (nextMode: ResultViewMode) => {
      if (nextMode === "overview") {
        setJumpRequest(null);
      }
      setViewMode(nextMode);
      syncViewQueryParam(nextMode);
    },
    [syncViewQueryParam],
  );

  const handleOpenEvidenceInReview = useCallback(
    (questionNumber: number) => {
      jumpNonceRef.current += 1;
      setJumpRequest({
        questionNumber,
        nonce: jumpNonceRef.current,
      });
      setViewMode("review");
      syncViewQueryParam("review");
    },
    [syncViewQueryParam],
  );

  const defaultDurationSeconds = getDefaultDurationSeconds(
    result.durationSeconds,
    result.testMode,
    result.passageNumber,
  );
  const retryHref = buildPracticeHref(result.testSlug, {
    mode: result.testMode,
    passageNumber:
      result.testMode === "FULL_TEST" ? result.passageNumber : null,
    durationMinutes: result.isCustomDuration
      ? Math.max(1, Math.round(result.configuredDurationSeconds / 60))
      : null,
    defaultDurationMinutes: Math.max(
      1,
      Math.round(defaultDurationSeconds / 60),
    ),
    retake: true,
  });

  const modeLabel =
    result.testMode === "FULL_TEST" && result.passageNumber !== null
      ? `Passage ${result.passageNumber} · Luyện riêng từ Full Test`
      : result.attemptMode === "FULL_TEST"
        ? "Full Test (3 Passages)"
        : "Passage lẻ";

  const weakestAccuracy = useMemo(() => {
    const imperfect = result.questionTypeBreakdown.filter(
      (item) => item.accuracyPercent < 100,
    );
    if (imperfect.length === 0) return null;
    return Math.min(...imperfect.map((item) => item.accuracyPercent));
  }, [result.questionTypeBreakdown]);

  const filteredQuestions = useMemo(() => {
    return result.questions.filter((q) => {
      if (activeFilter === "INCORRECT") return q.status === "INCORRECT";
      if (activeFilter === "UNANSWERED") return q.status === "UNANSWERED";
      if (activeFilter === "FLAGGED") return q.isFlagged;
      return true;
    });
  }, [result.questions, activeFilter]);

  const filterOptions: Array<{
    key: AnswerFilter;
    testId: string;
    label: string;
    count: number;
  }> = [
    {
      key: "ALL",
      testId: "result-filter-all",
      label: "Tất cả",
      count: result.totalQuestions,
    },
    {
      key: "INCORRECT",
      testId: "result-filter-incorrect",
      label: "Chỉ câu sai",
      count: result.incorrectCount,
    },
    {
      key: "UNANSWERED",
      testId: "result-filter-unanswered",
      label: "Bỏ trống",
      count: result.unansweredCount,
    },
    {
      key: "FLAGGED",
      testId: "result-filter-flagged",
      label: "Gắn cờ",
      count: result.flaggedCount,
    },
  ];

  const viewTabsBar = (
    <div
      role="tablist"
      aria-label="Chế độ xem kết quả"
      className="grid w-full grid-cols-2 items-center gap-1 rounded-xl border border-[#E4E2DC] bg-[#F4F3EE] p-1 sm:inline-flex sm:w-auto"
    >
      <button
        type="button"
        role="tab"
        data-testid="result-tab-overview"
        aria-selected={viewMode === "overview"}
        onClick={() => handleSwitchViewMode("overview")}
        className={cn(
          "relative inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer sm:h-9 sm:px-3 sm:text-sm",
          viewMode === "overview"
            ? "border border-[#B8D8D6] bg-white text-[#0F5C5C] shadow-xs after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-[#0F5C5C]"
            : "border border-transparent text-[#4B5565] hover:text-[#1A2230]",
        )}
      >
        <BarChart3 className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
        <span className="sm:hidden">Tổng quan</span>
        <span className="hidden sm:inline">Tổng quan Điểm số</span>
      </button>

      <button
        type="button"
        role="tab"
        data-testid="result-tab-review"
        aria-selected={viewMode === "review"}
        onClick={() => handleSwitchViewMode("review")}
        className={cn(
          "relative inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer sm:h-9 sm:px-3 sm:text-sm",
          viewMode === "review"
            ? "border border-[#B8D8D6] bg-white text-[#0F5C5C] shadow-xs after:absolute after:inset-x-2 after:bottom-0 after:border-b-2 after:border-[#0F5C5C]"
            : "border border-transparent text-[#4B5565] hover:text-[#1A2230]",
        )}
      >
        <BookOpenCheck className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" aria-hidden="true" />
        <span className="sm:hidden">Giải thích (2 cột)</span>
        <span className="hidden sm:inline">Giải thích &amp; Dẫn chứng (2 cột)</span>
      </button>
    </div>
  );

  if (viewMode === "review") {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Compact Top Result & Mode Switch Bar */}
        <section
          aria-labelledby="result-title"
          className="shrink-0 border-b border-[#E4E2DC] bg-white px-3 py-1.5 sm:px-5 sm:py-2.5"
        >
          <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2">
            <div className="order-1 flex min-w-0 flex-1 items-center gap-2">
              <h1
                id="result-title"
                className="min-w-0 truncate font-serif text-sm font-bold text-[#1A2230] sm:text-lg"
              >
                {result.testTitle}
              </h1>

              <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                <Badge variant="teal" className="font-bold">
                  Band {result.bandScore.toFixed(1)}
                </Badge>
                <Badge
                  variant="neutral"
                  className="hidden font-semibold sm:inline-flex"
                >
                  {result.score}/{result.totalQuestions} câu (
                  {result.accuracyPercent.toFixed(1)}%)
                </Badge>
              </div>
            </div>

            <div className="order-3 w-full sm:w-auto lg:order-2">
              {viewTabsBar}
            </div>

            <div className="order-2 flex shrink-0 items-center gap-1.5 lg:order-3">
              <Link
                href="/"
                data-testid="result-back-home-link"
                aria-label="Quay lại Kho đề"
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Kho đề</span>
              </Link>
              <Link
                href={retryHref}
                data-testid="result-retry-link"
                aria-label="Làm lại đề này"
                className={buttonVariants({ variant: "primary", size: "sm" })}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Làm lại</span>
              </Link>
            </div>
          </div>
        </section>

        <ReviewSplitWorkspace
          result={result}
          initialJumpRequest={jumpRequest}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Header Context & Actions */}
      <section
        aria-labelledby="result-title"
        className="rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_3px_rgba(26,34,48,0.04)] sm:p-7"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  result.attemptMode === "FULL_TEST" ? "burgundy" : "teal"
                }
              >
                {modeLabel}
              </Badge>

              {result.submitReason === "EXPIRED" ? (
                <Badge
                  variant="amber"
                  data-testid="result-expired-notice"
                  className="font-semibold"
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Hết giờ (00:00) — Tự động thu bài &amp; chấm điểm
                  </span>
                </Badge>
              ) : (
                <Badge
                  variant="emerald"
                  data-testid="result-manual-notice"
                  className="font-semibold"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đã nộp bài hoàn tất</span>
                </Badge>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <h1
                id="result-title"
                className="font-serif text-2xl font-bold tracking-tight text-[#1A2230] sm:text-3xl"
              >
                {result.testTitle}
              </h1>
              <p className="text-xs font-medium text-[#4B5565] sm:text-sm">
                {result.testSource} · {result.testTopic} · Nộp lúc{" "}
                <span className="font-mono text-[#1A2230]">
                  {result.submittedAtFormatted}
                </span>{" "}
                (GMT+7)
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <Link
              href="/"
              data-testid="result-back-home-link"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Quay lại Kho đề</span>
            </Link>

            <Link
              href={retryHref}
              data-testid="result-retry-link"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Làm lại đề này</span>
            </Link>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EFECE5] pt-4">
          {viewTabsBar}
          <p className="text-xs font-medium text-[#4B5565]">
            Mở chế độ <strong className="text-[#1A2230]">Giải thích &amp; Dẫn chứng (2 cột)</strong> để đối chiếu bài đọc và cuộn tự động tới câu dẫn chứng.
          </p>
        </div>

        {/* 4 Summary KPI Cards */}
        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* Band Score Card */}
          <div
            data-testid="result-band-card"
            className="flex flex-col justify-between rounded-xl border border-[#B8D8D6] bg-[#ECF4F3]/65 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span
                data-testid="result-band-type-label"
                className="text-xs font-semibold text-[#0F5C5C]"
              >
                {result.isEstimatedBand
                  ? "Band ước lượng tương đương"
                  : "Band Score IELTS Academic"}
              </span>
              <Award className="h-4 w-4 shrink-0 text-[#0F5C5C]" aria-hidden="true" />
            </div>
            <p
              data-testid="result-band-score"
              className="mt-2 font-serif text-4xl font-bold tracking-tight text-[#0F5C5C] tabular-nums"
            >
              {result.bandScore.toFixed(1)}
            </p>
            <p className="mt-1.5 text-[11px] leading-snug text-[#3B5555]">
              {result.isEstimatedBand
                ? `Quy đổi tham khảo từ tỷ lệ ${result.score}/${result.totalQuestions} câu (≈ ${result.equivalentScore40}/40 câu Full Test).`
                : "Quy đổi trực tiếp theo thang chuẩn IELTS Academic Reading (40 câu)."}
            </p>
          </div>

          {/* Raw Score Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#EFECE5] bg-[#FAF9F6] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#4B5565]">
                Tổng số câu đúng
              </span>
              <CheckCircle2
                className="h-4 w-4 shrink-0 text-[#136F46]"
                aria-hidden="true"
              />
            </div>
            <p
              data-testid="result-raw-score"
              className="mt-2 text-3xl font-bold text-[#1A2230] tabular-nums"
            >
              {result.score}/{result.totalQuestions}
            </p>
            <p className="mt-1.5 text-xs font-medium text-[#4B5565] tabular-nums">
              <span className="text-[#136F46]">{result.correctCount} Đúng</span>{" "}
              ·{" "}
              <span className="text-[#8C2D38]">
                {result.incorrectCount} Sai
              </span>{" "}
              · <span>{result.unansweredCount} Bỏ trống</span>
            </p>
          </div>

          {/* Accuracy Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#EFECE5] bg-[#FAF9F6] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#4B5565]">
                Tỷ lệ chính xác
              </span>
              <Target
                className="h-4 w-4 shrink-0 text-[#0F5C5C]"
                aria-hidden="true"
              />
            </div>
            <p
              data-testid="result-accuracy"
              className="mt-2 text-3xl font-bold text-[#1A2230] tabular-nums"
            >
              {result.accuracyPercent.toFixed(1)}%
            </p>
            <div className="mt-2 space-y-1">
              <div
                role="progressbar"
                aria-valuenow={result.accuracyPercent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Tỷ lệ chính xác toàn bài"
                className="h-2 w-full overflow-hidden rounded-full bg-[#E4E2DC]"
              >
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, Math.max(0, result.accuracyPercent))}%`,
                    backgroundColor: getAccuracyTone(result.accuracyPercent)
                      .barColor,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Time Spent Card */}
          <div className="flex flex-col justify-between rounded-xl border border-[#EFECE5] bg-[#FAF9F6] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#4B5565]">
                Thời gian làm bài
              </span>
              <Clock
                className="h-4 w-4 shrink-0 text-[#4B5565]"
                aria-hidden="true"
              />
            </div>
            <p
              data-testid="result-time-spent"
              className="mt-2 font-mono text-3xl font-bold text-[#1A2230] tabular-nums"
            >
              {formatCountdown(result.timeSpentSeconds, true)}
            </p>
            <p
              data-testid="result-target-duration"
              className="mt-1.5 text-xs font-medium text-[#4B5565] tabular-nums"
            >
              {result.isCustomDuration
                ? "Mục tiêu tùy chỉnh: "
                : "Thời lượng quy chuẩn: "}
              <span className="font-mono text-[#1A2230]">
                {formatCountdown(result.configuredDurationSeconds, true)}
                {result.isCustomDuration
                  ? ` (${Math.max(1, Math.round(result.configuredDurationSeconds / 60))} phút)`
                  : ""}
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Breakdown Analytics Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Passage Breakdown */}
        <Card data-testid="result-passage-breakdown">
          <CardHeader className="flex flex-row items-center justify-between gap-2 border-b border-[#EFECE5] pb-3.5">
            <div className="flex items-center gap-2">
              <BookOpen
                className="h-4 w-4 shrink-0 text-[#0F5C5C]"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[#1A2230]">
                Phân tích theo Passage
              </h2>
            </div>
            <span className="text-xs font-medium text-[#4B5565] tabular-nums">
              {result.passageBreakdown.length} bài đọc
            </span>
          </CardHeader>
          <CardContent className="space-y-3.5 pt-4">
            {result.passageBreakdown.map((p) => {
              const tone = getAccuracyTone(p.accuracyPercent);
              return (
                <div
                  key={p.passageNumber}
                  data-testid={`result-passage-row-${p.passageNumber}`}
                  className="space-y-2 rounded-xl border border-[#EFECE5] bg-[#FAF9F6] p-3.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#0F5C5C] tabular-nums">
                        Passage {p.passageNumber} (Câu {p.startQuestion}–
                        {p.endQuestion})
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-[#1A2230]">
                        {p.passageTitle}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="text-sm font-bold text-[#1A2230]">
                        {p.correctCount}/{p.totalQuestions}
                      </span>
                      <Badge variant={tone.badgeVariant}>
                        {p.accuracyPercent.toFixed(1)}%
                      </Badge>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={p.accuracyPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Độ chính xác Passage ${p.passageNumber}`}
                    className="h-2 w-full overflow-hidden rounded-full bg-[#E4E2DC]"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, p.accuracyPercent))}%`,
                        backgroundColor: tone.barColor,
                      }}
                    />
                  </div>
                  <p className="text-[11px] font-medium text-[#4B5565] tabular-nums">
                    {p.correctCount} đúng · {p.incorrectCount} sai ·{" "}
                    {p.unansweredCount} bỏ trống
                  </p>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Question Type Breakdown */}
        <Card data-testid="result-question-type-breakdown">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-[#EFECE5] pb-3.5">
            <div className="flex items-center gap-2">
              <BarChart3
                className="h-4 w-4 shrink-0 text-[#0F5C5C]"
                aria-hidden="true"
              />
              <h2 className="text-base font-bold text-[#1A2230]">
                Phân tích theo Dạng câu hỏi
              </h2>
            </div>
            {weakestAccuracy === null ? (
              <Badge variant="emerald">
                Hoàn thành xuất sắc mọi dạng bài
              </Badge>
            ) : (
              <span className="text-xs font-medium text-[#4B5565] tabular-nums">
                {result.questionTypeBreakdown.length} dạng bài
              </span>
            )}
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {result.questionTypeBreakdown.map((qt) => {
              const tone = getAccuracyTone(qt.accuracyPercent);
              const isWeakest =
                weakestAccuracy !== null &&
                qt.accuracyPercent === weakestAccuracy;

              return (
                <div
                  key={qt.questionType}
                  data-testid={`result-type-row-${qt.questionType}`}
                  className={cn(
                    "space-y-2 rounded-xl border p-3.5",
                    isWeakest
                      ? "border-[#E5C6CA] bg-[#F8ECEE]/45"
                      : "border-[#EFECE5] bg-[#FAF9F6]",
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[#1A2230]">
                          {qt.label}
                        </span>
                        {isWeakest ? (
                          <Badge
                            variant="burgundy"
                            data-testid={`result-weakest-badge-${qt.questionType}`}
                          >
                            Cần ôn luyện thêm
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-[11px] font-medium text-[#4B5565]">
                        Nhóm: {qt.categoryVi}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 tabular-nums">
                      <span className="text-sm font-bold text-[#1A2230]">
                        {qt.correctCount}/{qt.totalQuestions}
                      </span>
                      <Badge variant={tone.badgeVariant}>
                        {qt.accuracyPercent.toFixed(1)}%
                      </Badge>
                    </div>
                  </div>
                  <div
                    role="progressbar"
                    aria-valuenow={qt.accuracyPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Độ chính xác dạng ${qt.label}`}
                    className="h-2 w-full overflow-hidden rounded-full bg-[#E4E2DC]"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, qt.accuracyPercent))}%`,
                        backgroundColor: tone.barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Answers Comparison Table */}
      <Card data-testid="result-answers-section">
        <CardHeader className="space-y-4 border-b border-[#EFECE5] pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="answers-table-heading"
                className="text-lg font-bold text-[#1A2230]"
              >
                Bảng đối chiếu toàn bộ câu trả lời
              </h2>
              <p className="text-xs text-[#4B5565]">
                Đối chiếu đáp án bạn đã điền với bộ đáp án chấp nhận chuẩn
                IELTS Reading.
              </p>
            </div>
            <span className="text-xs font-medium text-[#4B5565] tabular-nums">
              Đang hiển thị{" "}
              <strong className="text-[#1A2230]">
                {filteredQuestions.length}
              </strong>{" "}
              / {result.totalQuestions} câu
            </span>
          </div>

          {/* Filter Pills */}
          <div
            role="group"
            aria-label="Lọc danh sách câu trả lời"
            className="flex flex-wrap items-center gap-2"
          >
            {filterOptions.map((opt) => {
              const active = activeFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-testid={opt.testId}
                  aria-pressed={active}
                  onClick={() => setActiveFilter(opt.key)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                    active
                      ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                      : "border-[#E4E2DC] bg-[#F7F6F2] text-[#4B5565] hover:bg-[#ECE9E0] hover:text-[#1A2230]",
                  )}
                >
                  <span>{opt.label}</span>
                  <span
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[11px] font-bold",
                      active
                        ? "bg-white/20 text-white"
                        : "bg-white text-[#1A2230]",
                    )}
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        </CardHeader>

        <CardContent className="p-4 sm:p-5 md:p-0">
          {filteredQuestions.length === 0 ? (
            <div
              data-testid="result-filter-empty"
              className="rounded-xl border border-dashed border-[#D5D1C7] bg-[#FAF9F6] px-4 py-10 text-center"
            >
              <p className="text-sm font-semibold text-[#1A2230]">
                Không có câu hỏi nào thuộc nhóm lọc này.
              </p>
              <p className="mt-1 text-xs text-[#4B5565]">
                Chọn &ldquo;Tất cả&rdquo; để xem lại toàn bộ bảng đối chiếu đáp
                án.
              </p>
            </div>
          ) : (
            <div
              role="region"
              aria-labelledby="answers-table-heading"
              className="min-w-0"
            >
              <table
                data-testid="result-answers-table"
                className="block w-full border-collapse text-left text-sm md:table"
              >
                <thead className="hidden border-b border-[#E4E2DC] bg-[#FAF9F6] text-xs font-semibold tracking-wide text-[#4B5565] uppercase md:table-header-group">
                  <tr>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Câu hỏi
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Dạng bài
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Đáp án của bạn
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Đáp án đúng chuẩn IELTS
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Gắn cờ
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Trạng thái
                    </th>
                    <th scope="col" className="px-4 py-3 whitespace-nowrap">
                      Dẫn chứng
                    </th>
                  </tr>
                </thead>

                <tbody className="block space-y-3 md:table-row-group md:space-y-0">
                  {filteredQuestions.map((q) => {
                    const meta = QUESTION_TYPE_META[q.questionType];
                    const primaryAccepted =
                      q.groupAcceptedAnswers && q.groupAcceptedAnswers.length > 0
                        ? q.groupAcceptedAnswers.join(", ")
                        : (q.acceptedAnswers[0] ?? "");
                    const extraVariants =
                      q.groupAcceptedAnswers === null &&
                      q.acceptedAnswers.length > 1
                        ? q.acceptedAnswers.slice(1)
                        : [];

                    return (
                      <tr
                        key={q.questionNumber}
                        data-testid={`result-question-row-${q.questionNumber}`}
                        data-status={q.status}
                        data-flagged={q.isFlagged ? "true" : "false"}
                        className="relative block rounded-xl border border-[#E4E2DC] bg-[#FAF9F6]/70 p-3.5 md:table-row md:rounded-none md:border-0 md:border-b md:border-[#EFECE5] md:bg-transparent md:p-0 md:hover:bg-[#FAF9F6]/70"
                      >
                        <th
                          scope="row"
                          className="flex items-center gap-2 pb-2 pr-24 font-semibold text-[#1A2230] md:table-cell md:px-4 md:py-3.5 md:pr-4 md:align-top md:whitespace-nowrap"
                        >
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="text-sm font-bold text-[#1A2230]">
                              Câu {q.questionNumber}
                            </span>
                            <Badge variant="neutral">P{q.passageNumber}</Badge>
                          </div>
                        </th>

                        <td className="block py-1 md:table-cell md:px-4 md:py-3.5 md:align-top">
                          <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#4B5565] md:hidden">
                            Dạng bài:
                          </span>
                          <Badge variant="neutral">{meta.shortLabel}</Badge>
                        </td>

                        <td className="block min-w-0 py-1.5 md:table-cell md:px-4 md:py-3.5 md:align-top">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#4B5565] md:hidden">
                            Đáp án của bạn
                          </span>
                          <div className="min-w-0 space-y-1.5">
                            <p
                              data-testid={`result-user-answer-${q.questionNumber}`}
                              className={cn(
                                "min-w-0 font-medium [overflow-wrap:anywhere]",
                                q.isUnanswered
                                  ? "italic text-[#6E7787]"
                                  : q.isCorrect
                                    ? "text-[#136F46]"
                                    : "text-[#8C2D38]",
                              )}
                            >
                              {q.isUnanswered
                                ? "— (Bỏ trống)"
                                : q.userAnswer}
                            </p>
                            {q.exceededWordLimit && q.wordLimit !== null ? (
                              <span
                                data-testid={`result-word-limit-badge-${q.questionNumber}`}
                                className="inline-flex items-center gap-1 rounded-md border border-[#F1D59B] bg-[#FEF6E6] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]"
                              >
                                <AlertTriangle
                                  className="h-3 w-3 shrink-0"
                                  aria-hidden="true"
                                />
                                <span>
                                  Vượt giới hạn từ ({q.wordCount}/{q.wordLimit}{" "}
                                  từ)
                                </span>
                              </span>
                            ) : null}
                          </div>
                        </td>

                        <td className="block min-w-0 py-1.5 md:table-cell md:px-4 md:py-3.5 md:align-top">
                          <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-[#4B5565] md:hidden">
                            Đáp án đúng
                          </span>
                          <div
                            data-testid={`result-accepted-answers-${q.questionNumber}`}
                            className="min-w-0 space-y-1 [overflow-wrap:anywhere]"
                          >
                            <p className="font-semibold text-[#0F5C5C]">
                              {primaryAccepted}
                            </p>
                            {q.groupAcceptedAnswers !== null ? (
                              <p className="text-[11px] text-[#4B5565]">
                                Nhóm chọn nhiều đáp án (chấm độc lập không phụ
                                thuộc thứ tự)
                              </p>
                            ) : null}
                            {extraVariants.length > 0 ? (
                              <p className="text-xs text-[#4B5565]">
                                Biến thể chấp nhận:{" "}
                                <span className="font-medium text-[#1A2230]">
                                  {extraVariants.join(" · ")}
                                </span>
                              </p>
                            ) : null}
                          </div>
                        </td>

                        <td className="block py-1 md:table-cell md:px-4 md:py-3.5 md:align-top md:whitespace-nowrap">
                          <span className="mr-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#4B5565] md:hidden">
                            Gắn cờ:
                          </span>
                          {q.isFlagged ? (
                            <Badge
                              variant="amber"
                              data-testid={`result-flag-badge-${q.questionNumber}`}
                            >
                              <Flag className="h-3 w-3" aria-hidden="true" />
                              <span>Gắn cờ</span>
                            </Badge>
                          ) : (
                            <span className="text-xs text-[#6E7787]">—</span>
                          )}
                        </td>

                        <td className="absolute right-3.5 top-3.5 block md:static md:table-cell md:px-4 md:py-3.5 md:align-top md:whitespace-nowrap">
                          {renderStatusBadge(q.status, q.questionNumber)}
                        </td>

                        <td className="block pt-2 md:table-cell md:px-4 md:py-3.5 md:align-top md:whitespace-nowrap">
                          <button
                            type="button"
                            data-testid={`overview-view-evidence-${q.questionNumber}`}
                            onClick={() =>
                              handleOpenEvidenceInReview(q.questionNumber)
                            }
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#2563EB] bg-[#DBEAFE] px-2.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#BFDBFE] cursor-pointer"
                          >
                            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Xem dẫn chứng</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
