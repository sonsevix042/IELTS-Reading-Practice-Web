"use client";

import { Flag } from "lucide-react";
import { isQuestionAnswered } from "@/lib/exam-questions";
import type { ExamThemeTokens } from "@/lib/exam-theme";
import type {
  StudySessionDTO,
  StudyUnitDTO,
  StudyUnitGradeDTO,
} from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface StudyPaletteProps {
  session: StudySessionDTO;
  activeUnitId: string;
  activeQuestionNumber: number;
  answersByUnit: Record<string, Record<number, string>>;
  flaggedByUnit: Record<string, number[]>;
  gradesByUnit: Record<string, StudyUnitGradeDTO>;
  onJumpToUnitQuestion: (unitId: string, questionNumber: number) => void;
  themeTokens: ExamThemeTokens;
}

function getUnitQuestionNumbers(unit: StudyUnitDTO): number[] {
  const nums: number[] = [];
  for (const g of unit.questionGroups) {
    for (const q of g.questions) {
      nums.push(q.questionNumber);
    }
  }
  return nums.sort((a, b) => a - b);
}

export function StudyPalette({
  session,
  activeUnitId,
  activeQuestionNumber,
  answersByUnit,
  flaggedByUnit,
  gradesByUnit,
  onJumpToUnitQuestion,
  themeTokens,
}: StudyPaletteProps) {
  let totalAnswered = 0;
  let totalFlagged = 0;
  let checkedScore = 0;
  let checkedQuestions = 0;

  for (const unit of session.units) {
    const qNums = getUnitQuestionNumbers(unit);
    const unitAnswers = answersByUnit[unit.unitId] ?? {};
    const unitFlagged = new Set(flaggedByUnit[unit.unitId] ?? []);
    for (const qNum of qNums) {
      if (isQuestionAnswered(unitAnswers[qNum])) totalAnswered += 1;
      if (unitFlagged.has(qNum)) totalFlagged += 1;
    }
    const grade = gradesByUnit[unit.unitId];
    if (grade) {
      checkedScore += grade.score;
      checkedQuestions += grade.totalQuestions;
    }
  }

  return (
    <footer
      data-testid="study-palette"
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="shrink-0 border-t px-3 py-2 sm:px-5"
    >
      <nav
        aria-label="Thanh điều hướng câu hỏi luyện tập"
        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
      >
        <div className="flex min-w-0 flex-1 items-center gap-4 overflow-x-auto pb-0.5">
          {session.units.map((unit, unitIdx) => {
            const qNums = getUnitQuestionNumbers(unit);
            const unitAnswers = answersByUnit[unit.unitId] ?? {};
            const unitFlagged = new Set(flaggedByUnit[unit.unitId] ?? []);
            const grade = gradesByUnit[unit.unitId];
            const gradeByQ = grade
              ? new Map(grade.questions.map((gq) => [gq.questionNumber, gq]))
              : null;
            const unitAnsweredCount = qNums.filter((n) =>
              isQuestionAnswered(unitAnswers[n]),
            ).length;

            return (
              <div
                key={unit.unitId}
                className="flex shrink-0 items-center gap-2"
              >
                <span
                  style={{
                    color:
                      unit.unitId === activeUnitId
                        ? themeTokens.id === "dark"
                          ? "#7ADFD6"
                          : themeTokens.accent
                        : themeTokens.inkMuted,
                  }}
                  className="text-[11px] font-bold whitespace-nowrap tabular-nums"
                >
                  Phần {unitIdx + 1} ·{" "}
                  {grade
                    ? `${grade.score}/${grade.totalQuestions} đúng`
                    : `${unitAnsweredCount}/${qNums.length}`}
                </span>

                <div className="flex items-center gap-1">
                  {qNums.map((qNum) => {
                    const isActive =
                      unit.unitId === activeUnitId &&
                      qNum === activeQuestionNumber;
                    const isFlagged = unitFlagged.has(qNum);
                    const isAnswered = isQuestionAnswered(unitAnswers[qNum]);
                    const gradedQ = gradeByQ?.get(qNum) ?? null;

                    let buttonStyle: Record<string, string>;
                    if (gradedQ) {
                      if (gradedQ.status === "CORRECT") {
                        buttonStyle = {
                          backgroundColor: themeTokens.answeredBg,
                          borderColor: isActive
                            ? themeTokens.activeRing
                            : themeTokens.answeredBorder,
                          color: themeTokens.answeredInk,
                          ...(isActive
                            ? {
                                boxShadow: `0 0 0 2px ${themeTokens.activeRing}`,
                              }
                            : {}),
                        };
                      } else if (gradedQ.status === "INCORRECT") {
                        buttonStyle =
                          themeTokens.id === "dark"
                            ? {
                                backgroundColor: "#3D1820",
                                borderColor: isActive
                                  ? themeTokens.activeRing
                                  : "#F87171",
                                color: "#FECACA",
                                ...(isActive
                                  ? {
                                      boxShadow: `0 0 0 2px ${themeTokens.activeRing}`,
                                    }
                                  : {}),
                              }
                            : {
                                backgroundColor: "#FDECEC",
                                borderColor: isActive
                                  ? themeTokens.activeRing
                                  : "#E5A0A4",
                                color: "#8C2D38",
                                ...(isActive
                                  ? {
                                      boxShadow: `0 0 0 2px ${themeTokens.activeRing}`,
                                    }
                                  : {}),
                              };
                      } else {
                        buttonStyle = {
                          backgroundColor: themeTokens.mutedBg,
                          borderColor: isActive
                            ? themeTokens.activeRing
                            : themeTokens.border,
                          color: themeTokens.inkMuted,
                          ...(isActive
                            ? {
                                boxShadow: `0 0 0 2px ${themeTokens.activeRing}`,
                              }
                            : {}),
                        };
                      }
                    } else if (isAnswered) {
                      buttonStyle = {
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
                      };
                    } else if (isActive) {
                      buttonStyle = {
                        backgroundColor: themeTokens.accent,
                        borderColor: themeTokens.activeRing,
                        color: themeTokens.accentInk,
                        boxShadow: `0 0 0 2px ${themeTokens.activeRing}`,
                      };
                    } else if (isFlagged) {
                      buttonStyle = {
                        backgroundColor: themeTokens.flagBg,
                        borderColor: themeTokens.flagBorder,
                        color: themeTokens.flagInk,
                      };
                    } else {
                      buttonStyle = {
                        backgroundColor: themeTokens.surfaceBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.ink,
                      };
                    }

                    return (
                      <button
                        key={`${unit.unitId}-q-${qNum}`}
                        type="button"
                        data-testid={`study-palette-${unitIdx}-q-${qNum}`}
                        data-active={isActive ? "true" : "false"}
                        data-flagged={isFlagged ? "true" : "false"}
                        data-answered={isAnswered ? "true" : "false"}
                        data-grade-status={gradedQ?.status ?? ""}
                        aria-current={isActive ? "true" : undefined}
                        aria-label={`Phần ${unitIdx + 1}, Câu ${qNum}${gradedQ ? ` (${gradedQ.status === "CORRECT" ? "đúng" : gradedQ.status === "INCORRECT" ? "sai" : "bỏ trống"})` : isAnswered ? " (đã trả lời)" : " (chưa làm)"}${isFlagged ? " (đã gắn cờ)" : ""}`}
                        onClick={() => onJumpToUnitQuestion(unit.unitId, qNum)}
                        style={buttonStyle}
                        className="relative inline-flex h-8 min-w-[30px] items-center justify-center rounded-md border px-1.5 text-xs font-bold tabular-nums transition-transform active:scale-95 cursor-pointer"
                      >
                        <span>{qNum}</span>
                        {isFlagged ? (
                          <span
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

        <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end">
          <span
            data-testid="study-palette-summary"
            style={{
              backgroundColor: themeTokens.answeredBg,
              borderColor: themeTokens.answeredBorder,
              color: themeTokens.answeredInk,
            }}
            className="inline-flex items-center rounded-md border px-2 py-1 text-[11px] font-bold tabular-nums whitespace-nowrap"
          >
            Đã làm {totalAnswered}/{session.totalQuestions} câu
            {checkedQuestions > 0
              ? ` · Đúng ${checkedScore}/${checkedQuestions}`
              : ""}
          </span>

          <div
            style={{ color: themeTokens.inkMuted }}
            className="hidden shrink-0 items-center gap-2 text-[11px] font-medium xl:flex"
          >
            <span className="inline-flex items-center gap-1">
              <Flag
                className="h-3 w-3 fill-[#D97706] text-[#D97706]"
                aria-hidden="true"
              />
              <span className="tabular-nums">Gắn cờ ({totalFlagged})</span>
            </span>
          </div>
        </div>
      </nav>
    </footer>
  );
}
