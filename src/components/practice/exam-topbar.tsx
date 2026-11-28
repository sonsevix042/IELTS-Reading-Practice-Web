"use client";

import { ArrowLeft, Clock, Eye, EyeOff, Loader2, Send } from "lucide-react";
import Link from "next/link";
import {
  EXAM_FONT_SIZES,
  EXAM_THEMES,
  EXAM_THEME_CONFIG,
  type ExamFontSize,
  type ExamTheme,
  type ExamThemeTokens,
  type TimerSeverity,
} from "@/lib/exam-workspace";
import type { TestModeValue } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface ExamTopbarProps {
  title: string;
  mode: TestModeValue;
  selectedPassageNumber: number | null;
  fontSize: ExamFontSize;
  onFontSizeChange: (size: ExamFontSize) => void;
  theme: ExamTheme;
  onThemeChange: (theme: ExamTheme) => void;
  themeTokens: ExamThemeTokens;
  formattedTime: string;
  timerSeverity: TimerSeverity;
  configuredDurationMinutes: number;
  isCustomDuration: boolean;
  showSeconds: boolean;
  onToggleShowSeconds: () => void;
  isSubmitted: boolean;
  isSubmitting: boolean;
  onOpenSubmitConfirm: () => void;
}

function getTimerBadgeStyles(
  severity: TimerSeverity,
  theme: ExamTheme,
  tokens: ExamThemeTokens,
): { backgroundColor: string; borderColor: string; color: string } {
  if (severity === "critical" || severity === "expired") {
    return theme === "dark"
      ? { backgroundColor: "#3D1820", borderColor: "#F87171", color: "#FECACA" }
      : { backgroundColor: "#FDECEC", borderColor: "#E5A0A4", color: "#991B1B" };
  }
  if (severity === "warning") {
    return theme === "dark"
      ? { backgroundColor: "#3B2B0F", borderColor: "#F59E0B", color: "#FDE68A" }
      : { backgroundColor: "#FEF6E6", borderColor: "#F1D59B", color: "#9A5B0B" };
  }
  return {
    backgroundColor: tokens.accentSoftBg,
    borderColor: tokens.accentSoftBorder,
    color: tokens.ink,
  };
}

export function ExamTopbar({
  title,
  mode,
  selectedPassageNumber,
  fontSize,
  onFontSizeChange,
  theme,
  onThemeChange,
  themeTokens,
  formattedTime,
  timerSeverity,
  configuredDurationMinutes,
  isCustomDuration,
  showSeconds,
  onToggleShowSeconds,
  isSubmitted,
  isSubmitting,
  onOpenSubmitConfirm,
}: ExamTopbarProps) {
  const modeLabel =
    mode === "FULL_TEST" && selectedPassageNumber !== null
      ? `Luyện riêng Passage ${selectedPassageNumber} (từ Full Test)`
      : mode === "FULL_TEST"
        ? "Full Test (3 Passages)"
        : "Passage lẻ";

  const timerStyle = getTimerBadgeStyles(timerSeverity, theme, themeTokens);

  return (
    <header
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="shrink-0 border-b px-3 py-2 sm:px-4 lg:px-5"
    >
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <Link
            href="/"
            aria-label="Quay lại Kho đề"
            style={{
              borderColor: themeTokens.border,
              backgroundColor: themeTokens.surfaceBg,
              color: themeTokens.ink,
            }}
            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-opacity hover:opacity-85"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Kho đề</span>
          </Link>

          <span
            style={{
              backgroundColor: themeTokens.accentSoftBg,
              borderColor: themeTokens.accentSoftBorder,
              color: theme === "dark" ? "#7ADFD6" : themeTokens.accent,
            }}
            className="inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-tight whitespace-nowrap"
          >
            {modeLabel}
          </span>

          <h1
            title={title}
            className="min-w-[140px] flex-1 truncate text-sm font-semibold sm:text-[15px]"
          >
            {title}
          </h1>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Cỡ chữ bài đọc"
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
                    data-testid={`font-size-${size}`}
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
              aria-label="Chủ đề màu nền phòng thi"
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
                    data-testid={`exam-theme-${t}`}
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

          <div className="flex flex-wrap items-center gap-2">
            {isCustomDuration ? (
              <span
                data-testid="exam-target-duration-badge"
                style={{
                  backgroundColor: themeTokens.accentSoftBg,
                  borderColor: themeTokens.accentSoftBorder,
                  color: theme === "dark" ? "#7ADFD6" : themeTokens.accent,
                }}
                className="inline-flex h-8 shrink-0 items-center rounded-lg border px-2 text-[11px] font-semibold whitespace-nowrap"
              >
                Mục tiêu: {configuredDurationMinutes} phút
              </span>
            ) : null}

            <div
              data-testid="exam-timer"
              data-timer-state={timerSeverity}
              style={timerStyle}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5"
            >
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span
                data-testid="exam-timer-display"
                className="font-mono text-xs font-bold tracking-tight tabular-nums sm:text-sm"
              >
                {formattedTime}
              </span>
              <button
                type="button"
                data-testid="toggle-timer-seconds"
                aria-pressed={!showSeconds}
                aria-label={showSeconds ? "Ẩn phần giây" : "Hiện phần giây"}
                title={showSeconds ? "Ẩn phần giây" : "Hiện phần giây"}
                onClick={onToggleShowSeconds}
                className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded transition-opacity hover:opacity-75 cursor-pointer"
              >
                {showSeconds ? (
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            <button
              type="button"
              data-testid="submit-exam-btn"
              disabled={isSubmitting || isSubmitted}
              onClick={onOpenSubmitConfirm}
              style={{
                backgroundColor: themeTokens.accent,
                color: themeTokens.accentInk,
              }}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold whitespace-nowrap transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-65 cursor-pointer"
            >
              {isSubmitting || isSubmitted ? (
                <>
                  <Loader2
                    className="h-3.5 w-3.5 shrink-0 animate-spin"
                    aria-hidden="true"
                  />
                  <span>Đang chấm điểm...</span>
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Nộp bài</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}