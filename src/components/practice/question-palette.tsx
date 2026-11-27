"use client";

import { Flag } from "lucide-react";
import {
  countAnsweredQuestions,
  getPassageAnsweredCount,
  getPassageQuestionRange,
  isQuestionAnswered,
  type ExamThemeTokens,
} from "@/lib/exam-workspace";
import type { SafePassageDTO } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface QuestionPaletteProps {
  passages: SafePassageDTO[];
  activeQuestionNumber: number;
  flaggedQuestions: ReadonlySet<number>;
  answers: Record<number, string>;
  onJumpToQuestion: (questionNumber: number) => void;
  themeTokens: ExamThemeTokens;
}

export function QuestionPalette({
  passages,
  activeQuestionNumber,
  flaggedQuestions,
  answers,
  onJumpToQuestion,
  themeTokens,
}: QuestionPaletteProps) {
  const allQuestionNumbers = passages.flatMap(
    (p) => getPassageQuestionRange(p).questionNumbers,
  );
  const totalQuestions = allQuestionNumbers.length;
  const totalAnswered = countAnsweredQuestions(allQuestionNumbers, answers);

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
        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto pb-0.5">
          {passages.map((passage) => {
            const range = getPassageQuestionRange(passage);
            const pStats = getPassageAnsweredCount(passage, answers);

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
                  {range.endQuestion}) · {pStats.answered}/{pStats.total}
                </span>

                <div className="flex items-center gap-1">
                  {range.questionNumbers.map((qNum) => {
                    const isActive = qNum === activeQuestionNumber;
                    const isFlagged = flaggedQuestions.has(qNum);
                    const isAnswered = isQuestionAnswered(answers[qNum]);

                    const buttonStyle = isAnswered
                      ? {
                          backgroundColor: themeTokens.answeredBg,
                          borderColor: isActive
                            ? themeTokens.activeRing
                            : isFlagged
                              ? themeTokens.flagBorder
                              : themeTokens.answeredBorder,
                          color: themeTokens.answeredInk,
                          ...(isActive
                            ? { boxShadow: `0 0 0 2px ${themeTokens.activeRing}` }
                            : {}),
                        }
                      : isActive
                        ? {
                            backgroundColor: themeTokens.accent,
                            borderColor: themeTokens.activeRing,
                            color: themeTokens.accentInk,
                            boxShadow: `0 0 0 2px ${themeTokens.activeRing}`,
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
                        data-answered={isAnswered ? "true" : "false"}
                        aria-current={isActive ? "true" : undefined}
                        aria-label={`Câu ${qNum}${isAnswered ? " (đã trả lời)" : " (chưa làm)"}${isFlagged ? " (đã gắn cờ)" : ""}${isActive ? " (đang xem)" : ""}`}
                        onClick={() => onJumpToQuestion(qNum)}
                        style={buttonStyle}
                        className="relative inline-flex h-8 min-w-[30px] items-center justify-center rounded-md border px-1.5 text-xs font-bold tabular-nums transition-transform active:scale-95 cursor-pointer"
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

        <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
          <span
            data-testid="palette-answered-summary"
            style={{
              backgroundColor: themeTokens.answeredBg,
              borderColor: themeTokens.answeredBorder,
              color: themeTokens.answeredInk,
            }}
            className="inline-flex items-center rounded-md border px-2 py-1 text-[11px] font-bold tabular-nums whitespace-nowrap"
          >
            Đã làm {totalAnswered}/{totalQuestions} câu
          </span>

          <div
            style={{ color: themeTokens.inkMuted }}
            className="hidden shrink-0 items-center gap-2.5 text-[11px] font-medium xl:flex"
          >
            <span className="inline-flex items-center gap-1">
              <span
                style={{
                  backgroundColor: themeTokens.answeredBg,
                  borderColor: themeTokens.answeredBorder,
                }}
                className="h-2.5 w-2.5 rounded-xs border"
                aria-hidden="true"
              />
              <span>Đã trả lời</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                style={{
                  backgroundColor: themeTokens.accent,
                  borderColor: themeTokens.activeRing,
                }}
                className="h-2.5 w-2.5 rounded-xs border"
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
        </div>
      </nav>
    </footer>
  );
}
