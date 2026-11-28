"use client";

import {
  BookOpenCheck,
  CalendarClock,
  Clock,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { buildPracticeHref, formatCountdown } from "@/lib/exam-timer";
import type { HistoryAttemptSummaryDTO } from "@/lib/ielts-types";

interface HistoryAttemptCardProps {
  attempt: HistoryAttemptSummaryDTO;
}

export function HistoryAttemptCard({ attempt }: HistoryAttemptCardProps) {
  const isFullTest = attempt.attemptMode === "FULL_TEST";
  const isPassageFromFullTest =
    attempt.testMode === "FULL_TEST" && attempt.passageNumber !== null;

  const modeLabel = isFullTest
    ? "Full Test"
    : isPassageFromFullTest
      ? `Passage ${attempt.passageNumber} · Từ Full Test`
      : "Passage lẻ";

  const targetDurationMinutes = Math.max(
    1,
    Math.round(attempt.configuredDurationSeconds / 60),
  );
  const retakeHref = buildPracticeHref(attempt.testSlug, {
    mode: attempt.testMode,
    passageNumber: isPassageFromFullTest ? attempt.passageNumber : null,
    durationMinutes: attempt.isCustomDuration ? targetDurationMinutes : null,
    defaultDurationMinutes: Math.max(
      1,
      Math.round(attempt.defaultDurationSeconds / 60),
    ),
    retake: true,
  });

  return (
    <li
      data-testid={`history-attempt-card-${attempt.attemptId}`}
      data-attempt-mode={attempt.attemptMode}
      className="rounded-2xl border border-[#E4E2DC] bg-white p-4 shadow-[0_1px_2px_rgba(26,34,48,0.03)] transition-colors hover:border-[#C9C4B8] sm:p-5"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Badges + Title + Metadata */}
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={isFullTest ? "burgundy" : "teal"}>
              {modeLabel}
            </Badge>
            <Badge variant={attempt.isEstimatedBand ? "amber" : "emerald"}>
              {attempt.isEstimatedBand ? "Ước lượng" : "Chính thức"}
            </Badge>
            {attempt.submitReason === "EXPIRED" ? (
              <Badge variant="neutral">Hết giờ (00:00)</Badge>
            ) : null}
          </div>

          <div className="min-w-0 space-y-1">
            <h3 className="font-serif text-lg font-semibold leading-snug text-[#1A2230]">
              {attempt.testTitle}
            </h3>
            <p className="text-xs font-medium text-[#4B5565]">
              {attempt.testSource} · {attempt.testTopic}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#4B5565] tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#0F5C5C]" aria-hidden="true" />
              <span>Thời gian làm:</span>
              <strong className="font-mono font-semibold text-[#1A2230]">
                {formatCountdown(attempt.timeSpentSeconds, true)}
              </strong>
              <span className="text-[#4B5565]">
                {" / "}Mục tiêu{" "}
                <span
                  data-testid={`history-attempt-target-duration-${attempt.attemptId}`}
                  className="font-mono font-semibold text-[#1A2230]"
                >
                  {formatCountdown(attempt.configuredDurationSeconds, true)}
                </span>
              </span>
              {attempt.isCustomDuration ? (
                <span className="inline-flex items-center rounded border border-[#B8D7D4] bg-[#E8F3F1] px-1.5 py-0.5 text-[10px] font-semibold text-[#0F5C5C]">
                  Mục tiêu {targetDurationMinutes} phút
                </span>
              ) : null}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarClock
                className="h-3.5 w-3.5 text-[#4B5565]"
                aria-hidden="true"
              />
              <span>Nộp lúc:</span>
              <span className="font-mono text-[#1A2230]">
                {attempt.submittedAtFormatted}
              </span>
              <span>(GMT+7)</span>
            </span>
          </div>
        </div>

        {/* Right: Metrics + Primary Actions */}
        <div className="flex flex-col gap-3 border-t border-[#EFECE5] pt-3.5 sm:flex-row sm:items-center sm:justify-between lg:border-t-0 lg:pt-0 lg:gap-5">
          <div className="flex items-center gap-3 tabular-nums">
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-3.5 py-2 text-center">
              <p className="text-[11px] font-medium text-[#4B5565]">Điểm số</p>
              <p className="text-base font-bold text-[#1A2230]">
                {attempt.score}/{attempt.totalQuestions}
              </p>
              <p className="text-[11px] font-semibold text-[#0F5C5C]">
                {attempt.accuracyPercent.toFixed(1)}%
              </p>
            </div>

            <div className="rounded-xl border border-[#B8D8D6] bg-[#ECF4F3]/75 px-3.5 py-2 text-center">
              <p className="text-[11px] font-semibold text-[#0F5C5C]">
                {attempt.isEstimatedBand ? "Band ước lượng" : "Band Score"}
              </p>
              <p className="font-serif text-2xl font-bold leading-tight text-[#0F5C5C]">
                {attempt.bandScore.toFixed(1)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/result/${attempt.attemptId}?view=review`}
              data-testid={`history-review-link-${attempt.attemptId}`}
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <BookOpenCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xem lại giải thích &amp; dẫn chứng</span>
            </Link>

            <Link
              href={retakeHref}
              data-testid={`history-retake-link-${attempt.attemptId}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Làm lại</span>
            </Link>
          </div>
        </div>
      </div>
    </li>
  );
}