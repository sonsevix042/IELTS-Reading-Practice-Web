"use client";

import { Flag } from "lucide-react";
import {
  getPassageQuestionRange,
  type ExamThemeTokens,
} from "@/lib/exam-workspace";
import type { SafePassageDTO } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface QuestionPaletteProps {
  passages: SafePassageDTO[];
  activeQuestionNumber: number;
  flaggedQuestions: ReadonlySet<number>;
  onJumpToQuestion: (questionNumber: number) => void;
  themeTokens: ExamThemeTokens;
}

export function QuestionPalette({
  passages,
  activeQuestionNumber,
  flaggedQuestions,
  onJumpToQuestion,
  themeTokens,
}: QuestionPaletteProps) {
  return (
    <footer
      data-testid="question-palette"
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="shrink-0 border-t px-3 py-2 sm:px-5"
    >
      <nav
        aria-label="Thanh điều hướng câu hỏi"
        className="flex items-center justify-between gap-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto pb-0.5">
          {passages.map((passage) => {
            const range = getPassageQuestionRange(passage);
            return (
              <div
                key={passage.passageNumber}
                className="flex shrink-0 items-center gap-2"
              >
                <span
                  style={{ color: themeTokens.inkMuted }}
                  className="text-[11px] font-bold whitespace-nowrap tabular-nums"
                >
                  P{passage.passageNumber} ({range.startQuestion}–
                  {range.endQuestion})
                </span>

                <div className="flex items-center gap-1">
                  {range.questionNumbers.map((qNum) => {
                    const isActive = qNum === activeQuestionNumber;
                    const isFlagged = flaggedQuestions.has(qNum);

                    const buttonStyle = isActive
                      ? {
                          backgroundColor: themeTokens.accent,
                          borderColor: themeTokens.accent,
                          color: themeTokens.accentInk,
                        }
                      : isFlagged
                        ? {
                            backgroundColor: themeTokens.flagBg,
                            borderColor: themeTokens.flagBorder,
                            color: themeTokens.flagInk,
                          }
                        : {
                            backgroundColor: themeTokens.surfaceBg,
                            borderColor: themeTokens.border,
                            color: themeTokens.ink,
                          };

                    return (
                      <button
                        key={qNum}
                        type="button"
                        data-testid={`palette-question-${qNum}`}
                        data-active={isActive ? "true" : "false"}
                        data-flagged={isFlagged ? "true" : "false"}
                        aria-current={isActive ? "true" : undefined}
                        aria-label={`Câu ${qNum}${isFlagged ? " (đã gắn cờ)" : ""}${isActive ? " (đang xem)" : ""}`}
                        onClick={() => onJumpToQuestion(qNum)}
                        style={buttonStyle}
                        className={cn(
                          "relative inline-flex h-8 min-w-[30px] items-center justify-center rounded-md border px-1.5 text-xs font-bold tabular-nums transition-transform active:scale-95 cursor-pointer",
                          isActive && "ring-2 ring-offset-1 ring-current/30",
                        )}
                      >
                        <span>{qNum}</span>
                        {isFlagged ? (
                          <span
                            data-testid={`palette-flag-dot-${qNum}`}
                            aria-hidden="true"
                            className={cn(
                              "absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-[#D97706]",
                              isActive
                                ? "ring-2 ring-white"
                                : "ring-1 ring-white/80",
                            )}
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{ color: themeTokens.inkMuted }}
          className="hidden shrink-0 items-center gap-3 text-[11px] font-medium xl:flex"
        >
          <span className="inline-flex items-center gap-1">
            <span
              style={{ backgroundColor: themeTokens.accent }}
              className="h-2.5 w-2.5 rounded-xs"
              aria-hidden="true"
            />
            <span>Đang xem</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Flag
              className="h-3 w-3 fill-[#D97706] text-[#D97706]"
              aria-hidden="true"
            />
            <span className="tabular-nums">
              Gắn cờ ({flaggedQuestions.size})
            </span>
          </span>
        </div>
      </nav>
    </footer>
  );
}