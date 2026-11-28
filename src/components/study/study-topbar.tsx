"use client";

import {
  ArrowLeft,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import {
  EXAM_FONT_SIZES,
  EXAM_THEMES,
  EXAM_THEME_CONFIG,
  type ExamFontSize,
  type ExamTheme,
  type ExamThemeTokens,
} from "@/lib/exam-theme";
import type { StudyModeValue } from "@/lib/ielts-types";
import { formatCountUp } from "@/lib/study-draft";
import { cn } from "@/lib/utils";

interface StudyTopbarProps {
  mode: StudyModeValue;
  totalUnits: number;
  totalQuestions: number;
  fontSize: ExamFontSize;
  onFontSizeChange: (size: ExamFontSize) => void;
  theme: ExamTheme;
  onThemeChange: (theme: ExamTheme) => void;
  themeTokens: ExamThemeTokens;
  elapsedSeconds: number;
  showTimer: boolean;
  onToggleShowTimer: () => void;
  isActiveUnitChecked: boolean;
  checkedUnitsCount: number;
  uncheckedUnitsCount: number;
  isChecking: boolean;
  onCheckActiveUnit: () => void;
  onCheckAllUnits: () => void;
  onResetActiveUnit: () => void;
  onResetSession: () => void;
}

export function StudyTopbar({
  mode,
  totalUnits,
  totalQuestions,
  fontSize,
  onFontSizeChange,
  theme,
  onThemeChange,
  themeTokens,
  elapsedSeconds,
  showTimer,
  onToggleShowTimer,
  isActiveUnitChecked,
  checkedUnitsCount,
  uncheckedUnitsCount,
  isChecking,
  onCheckActiveUnit,
  onCheckAllUnits,
  onResetActiveUnit,
  onResetSession,
}: StudyTopbarProps) {
  const formattedCountUp = formatCountUp(elapsedSeconds, showTimer);
  const sessionTitle =
    mode === "groups"
      ? `Luyện theo Dạng đề (${totalUnits} phần · ${totalQuestions} câu)`
      : `Luyện theo Passage (${totalUnits} Passage · ${totalQuestions} câu)`;

  return (
    <header
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="shrink-0 border-b px-3 py-2 sm:px-4 lg:px-5"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
        {/* Left: Back link + Mode badge + Session title */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1.5">
          <Link
            href="/study"
            data-testid="study-back-link"
            aria-label="Quay lại Trình tạo Phiên Luyện tập"
            style={{
              borderColor: themeTokens.border,
              backgroundColor: themeTokens.surfaceBg,
              color: themeTokens.ink,
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-opacity hover:opacity-85"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Tạo phiên</span>
          </Link>

          <span
            data-testid="study-mode-badge"
            style={{
              backgroundColor: themeTokens.accentSoftBg,
              borderColor: themeTokens.accentSoftBorder,
              color: theme === "dark" ? "#7ADFD6" : themeTokens.accent,
            }}
            className="inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-tight"
          >
            Chế độ Luyện tập · Không giới hạn thời gian
          </span>

          <h1
            title={sessionTitle}
            className="min-w-[140px] flex-1 truncate text-xs font-semibold sm:text-sm tabular-nums"
          >
            {sessionTitle}
          </h1>
        </div>

        {/* Right: Count-up Timer + Font/Theme + Check/Reset Actions */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 lg:justify-end">
          {/* Font & Theme */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Cỡ chữ bài đọc luyện tập"
              style={{
                backgroundColor: themeTokens.mutedBg,
                borderColor: themeTokens.border,
              }}
              className="inline-flex items-center rounded-lg border p-0.5"
            >
              {EXAM_FONT_SIZES.map((size) => {
                const active = fontSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    data-testid={`study-font-size-${size}`}
                    aria-pressed={active}
                    aria-label={`Cỡ chữ ${size}`}
                    onClick={() => onFontSizeChange(size)}
                    style={
                      active
                        ? {
                            backgroundColor: themeTokens.accent,
                            color: themeTokens.accentInk,
                          }
                        : { color: themeTokens.inkMuted }
                    }
                    className={cn(
                      "h-7 min-w-[26px] rounded-md px-1.5 text-[11px] font-bold transition-colors cursor-pointer",
                      !active && "hover:opacity-80",
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>

            <div
              role="group"
              aria-label="Chủ đề màu nền phòng luyện tập"
              style={{
                backgroundColor: themeTokens.mutedBg,
                borderColor: themeTokens.border,
              }}
              className="inline-flex items-center rounded-lg border p-0.5"
            >
              {EXAM_THEMES.map((t) => {
                const cfg = EXAM_THEME_CONFIG[t];
                const active = theme === t;
                return (
                  <button
                    key={t}
                    type="button"
                    data-testid={`study-theme-${t}`}
                    aria-pressed={active}
                    aria-label={`Chủ đề ${cfg.label}`}
                    onClick={() => onThemeChange(t)}
                    style={
                      active
                        ? {
                            backgroundColor: themeTokens.accent,
                            color: themeTokens.accentInk,
                          }
                        : { color: themeTokens.inkMuted }
                    }
                    className={cn(
                      "h-7 rounded-md px-2 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                      !active && "hover:opacity-80",
                    )}
                  >
                    {cfg.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Count-up Timer + Actions */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <div
              data-testid="study-countup-timer"
              data-timer-mode="countup"
              style={{
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.accentSoftBorder,
                color: themeTokens.ink,
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span
                data-testid="study-countup-display"
                className="font-mono text-xs font-bold tracking-tight tabular-nums whitespace-nowrap"
              >
                {showTimer ? `Đã luyện: ${formattedCountUp}` : formattedCountUp}
              </span>
              <button
                type="button"
                data-testid="study-toggle-timer"
                aria-pressed={!showTimer}
                aria-label={
                  showTimer ? "Ẩn bộ đếm thời gian" : "Hiện bộ đếm thời gian"
                }
                title={
                  showTimer ? "Ẩn bộ đếm thời gian" : "Hiện bộ đếm thời gian"
                }
                onClick={onToggleShowTimer}
                className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded transition-opacity hover:opacity-75 cursor-pointer"
              >
                {showTimer ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {!isActiveUnitChecked ? (
              <button
                type="button"
                data-testid="study-check-unit-btn"
                disabled={isChecking}
                onClick={onCheckActiveUnit}
                style={{
                  backgroundColor: themeTokens.accent,
                  color: themeTokens.accentInk,
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                {isChecking ? (
                  <>
                    <Loader2
                      className="h-3.5 w-3.5 shrink-0 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Đang chấm...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Kiểm tra phần hiện tại</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                data-testid="study-reset-unit-btn"
                disabled={isChecking}
                onClick={onResetActiveUnit}
                style={{
                  backgroundColor: themeTokens.surfaceBg,
                  borderColor: themeTokens.border,
                  color: themeTokens.ink,
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Làm lại phần này</span>
              </button>
            )}

            {totalUnits > 1 && uncheckedUnitsCount > 0 ? (
              <button
                type="button"
                data-testid="study-check-all-btn"
                disabled={isChecking}
                onClick={onCheckAllUnits}
                style={{
                  backgroundColor: themeTokens.answeredBg,
                  borderColor: themeTokens.answeredBorder,
                  color: themeTokens.answeredInk,
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Kiểm tra toàn phiên</span>
              </button>
            ) : null}

            {checkedUnitsCount >= 1 ? (
              <button
                type="button"
                data-testid="study-reset-session-btn"
                disabled={isChecking}
                onClick={onResetSession}
                style={{
                  backgroundColor:
                    theme === "dark" ? "#3D1820" : "#FDECEC",
                  borderColor:
                    theme === "dark" ? "#F87171" : "#E5A0A4",
                  color: theme === "dark" ? "#FECACA" : "#8C2D38",
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Luyện lại phiên</span>
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
