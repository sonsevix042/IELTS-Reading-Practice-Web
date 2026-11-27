"use client";

import { Flag } from "lucide-react";
import type { RefObject } from "react";
import {
  FONT_SIZE_CONFIG,
  getPassageQuestionRange,
  type ExamFontSize,
  type ExamThemeTokens,
} from "@/lib/exam-workspace";
import {
  QUESTION_TYPE_META,
  type GroupBody,
  type SafePassageDTO,
} from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface QuestionsPaneProps {
  passage: SafePassageDTO;
  activeQuestionNumber: number;
  flashQuestionNumber: number | null;
  flaggedQuestions: ReadonlySet<number>;
  onToggleFlag: (questionNumber: number) => void;
  onSelectQuestion: (questionNumber: number) => void;
  themeTokens: ExamThemeTokens;
  fontSize: ExamFontSize;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onScrollPositionChange: (passageNumber: number, scrollTop: number) => void;
}

function renderInlineWithSlots(
  text: string,
  themeTokens: ExamThemeTokens,
  activeQuestionNumber: number,
) {
  const parts = text.split(/(\{\{q\d+\}\})/g);
  return parts.map((part, idx) => {
    const match = /^\{\{q(\d+)\}\}$/.exec(part);
    if (!match) {
      return <span key={idx}>{part}</span>;
    }
    const qNum = Number(match[1]);
    const isActive = qNum === activeQuestionNumber;
    return (
      <span
        key={idx}
        data-slot-question={qNum}
        style={
          isActive
            ? {
                backgroundColor: themeTokens.accent,
                borderColor: themeTokens.accent,
                color: themeTokens.accentInk,
              }
            : {
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.accentSoftBorder,
                color: themeTokens.ink,
              }
        }
        className="mx-1 inline-flex items-center rounded border px-2 py-0.5 text-xs font-bold tabular-nums align-baseline"
      >
        Câu {qNum}
      </span>
    );
  });
}

function renderGroupBody(
  groupBody: GroupBody,
  themeTokens: ExamThemeTokens,
  activeQuestionNumber: number,
) {
  if (groupBody.kind === "paragraphs") {
    return (
      <div
        style={{
          backgroundColor: themeTokens.surfaceBg,
          borderColor: themeTokens.border,
        }}
        className="space-y-2.5 rounded-xl border p-3.5 text-sm leading-relaxed"
      >
        {groupBody.title ? (
          <h4 className="font-semibold text-sm">{groupBody.title}</h4>
        ) : null}
        {groupBody.blocks.map((block, idx) => (
          <p key={idx} className="leading-relaxed">
            {renderInlineWithSlots(block, themeTokens, activeQuestionNumber)}
          </p>
        ))}
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={groupBody.title ?? "Bảng câu hỏi"}
      style={{
        backgroundColor: themeTokens.surfaceBg,
        borderColor: themeTokens.border,
      }}
      className="max-w-full overflow-x-auto rounded-xl border"
    >
      {groupBody.title ? (
        <div
          style={{
            backgroundColor: themeTokens.mutedBg,
            borderColor: themeTokens.border,
          }}
          className="border-b px-3.5 py-2 text-xs font-bold"
        >
          {groupBody.title}
        </div>
      ) : null}
      <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr
            style={{
              backgroundColor: themeTokens.mutedBg,
              borderColor: themeTokens.border,
            }}
            className="border-b"
          >
            {groupBody.headers.map((header, idx) => (
              <th
                key={idx}
                scope="col"
                style={{ borderColor: themeTokens.border }}
                className="border-r px-3 py-2 font-semibold last:border-r-0"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {groupBody.rows.map((row, rowIdx) => (
            <tr
              key={rowIdx}
              style={{ borderColor: themeTokens.border }}
              className="border-b last:border-b-0"
            >
              {row.map((cell, cellIdx) => (
                <td
                  key={cellIdx}
                  style={{ borderColor: themeTokens.border }}
                  className="border-r px-3 py-2 align-top leading-relaxed last:border-r-0"
                >
                  {renderInlineWithSlots(
                    cell,
                    themeTokens,
                    activeQuestionNumber,
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function QuestionsPane({
  passage,
  activeQuestionNumber,
  flashQuestionNumber,
  flaggedQuestions,
  onToggleFlag,
  onSelectQuestion,
  themeTokens,
  fontSize,
  scrollContainerRef,
  onScrollPositionChange,
}: QuestionsPaneProps) {
  const range = getPassageQuestionRange(passage);
  const flaggedCount = range.questionNumbers.filter((n) =>
    flaggedQuestions.has(n),
  ).length;
  const questionFontPx = Math.min(FONT_SIZE_CONFIG[fontSize].px - 1, 18);

  return (
    <section
      aria-label={`Câu hỏi Passage ${passage.passageNumber}`}
      style={{
        backgroundColor: themeTokens.shellBg,
        color: themeTokens.ink,
      }}
      className="flex h-full min-h-0 flex-col"
    >
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
      >
        <div className="flex items-center gap-2 font-bold tabular-nums">
          <span>
            Câu hỏi Passage {passage.passageNumber} ({range.startQuestion}–
            {range.endQuestion})
          </span>
        </div>
        <span
          style={{ color: themeTokens.inkMuted }}
          className="font-medium tabular-nums"
        >
          Đã gắn cờ: {flaggedCount} câu
        </span>
      </div>

      <div
        ref={scrollContainerRef}
        data-testid="questions-scroll-container"
        onScroll={(e) =>
          onScrollPositionChange(
            passage.passageNumber,
            e.currentTarget.scrollTop,
          )
        }
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 sm:px-5 sm:py-5"
      >
        <div className="mx-auto max-w-3xl space-y-5 pb-10">
          {passage.questionGroups.map((group) => {
            const typeMeta = QUESTION_TYPE_META[group.questionType];
            return (
              <section
                key={group.id}
                style={{
                  backgroundColor: themeTokens.cardBg,
                  borderColor: themeTokens.border,
                }}
                className="space-y-4 rounded-xl border p-4 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold tabular-nums">
                      Questions {group.startQuestion}–{group.endQuestion}
                    </h3>
                    <span
                      style={{
                        backgroundColor: themeTokens.mutedBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.inkMuted,
                      }}
                      className="rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                    >
                      {typeMeta.shortLabel}
                    </span>
                  </div>

                  <p
                    style={{ color: themeTokens.inkMuted }}
                    className="text-xs leading-relaxed sm:text-sm"
                  >
                    {group.instruction}
                  </p>

                  {group.wordLimitLabel ? (
                    <p
                      style={{
                        backgroundColor:
                          themeTokens.id === "dark" ? "#3B1B23" : "#F8ECEE",
                        borderColor:
                          themeTokens.id === "dark" ? "#8C3B4A" : "#E5C6CA",
                        color:
                          themeTokens.id === "dark" ? "#FECDD3" : "#8C2D38",
                      }}
                      className="inline-block rounded-md border px-2.5 py-1 text-xs font-bold tracking-wide"
                    >
                      {group.wordLimitLabel}
                    </p>
                  ) : null}
                </div>

                {group.sharedOptions && group.sharedOptions.length > 0 ? (
                  <div
                    style={{
                      backgroundColor: themeTokens.surfaceBg,
                      borderColor: themeTokens.border,
                    }}
                    className="rounded-xl border p-3.5"
                  >
                    <p
                      style={{ color: themeTokens.inkMuted }}
                      className="mb-2 text-[11px] font-bold uppercase tracking-wider"
                    >
                      Danh sách lựa chọn ({group.sharedOptions.length})
                    </p>
                    <ul className="grid grid-cols-1 gap-1.5 text-xs sm:text-sm">
                      {group.sharedOptions.map((opt) => (
                        <li
                          key={opt.key}
                          className="flex items-start gap-2 leading-relaxed"
                        >
                          <span
                            style={{
                              backgroundColor: themeTokens.mutedBg,
                              borderColor: themeTokens.border,
                            }}
                            className="inline-flex min-w-[26px] shrink-0 items-center justify-center rounded border px-1.5 py-0.5 text-xs font-bold"
                          >
                            {opt.key}
                          </span>
                          <span className="min-w-0 flex-1">{opt.text}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {group.groupBody
                  ? renderGroupBody(
                      group.groupBody,
                      themeTokens,
                      activeQuestionNumber,
                    )
                  : null}

                <div className="space-y-2.5">
                  {group.questions.map((q) => {
                    const isActive = activeQuestionNumber === q.questionNumber;
                    const isFlagged = flaggedQuestions.has(q.questionNumber);
                    const isFlashing = flashQuestionNumber === q.questionNumber;

                    return (
                      <div
                        key={q.id}
                        id={`question-${q.questionNumber}`}
                        data-question-number={q.questionNumber}
                        data-active={isActive ? "true" : "false"}
                        data-flagged={isFlagged ? "true" : "false"}
                        data-flash={isFlashing ? "true" : "false"}
                        onClick={() => onSelectQuestion(q.questionNumber)}
                        style={{
                          backgroundColor: isActive
                            ? themeTokens.accentSoftBg
                            : themeTokens.surfaceBg,
                          borderColor: isFlashing
                            ? themeTokens.flagBorder
                            : isActive
                              ? themeTokens.accent
                              : isFlagged
                                ? themeTokens.flagBorder
                                : themeTokens.border,
                          fontSize: `${questionFontPx}px`,
                        }}
                        className={cn(
                          "rounded-xl border p-3.5 transition-shadow duration-150",
                          isFlashing && "ring-2 ring-[#D97706]/60",
                        )}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-start gap-2.5">
                            <span
                              style={
                                isActive
                                  ? {
                                      backgroundColor: themeTokens.accent,
                                      color: themeTokens.accentInk,
                                    }
                                  : {
                                      backgroundColor: themeTokens.mutedBg,
                                      color: themeTokens.ink,
                                    }
                              }
                              className="mt-0.5 inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-md px-1.5 text-xs font-bold tabular-nums"
                            >
                              {q.questionNumber}
                            </span>

                            <div className="min-w-0 flex-1 space-y-2">
                              <p className="leading-relaxed font-medium">
                                {q.prompt}
                              </p>

                              {q.options && q.options.length > 0 ? (
                                <ul className="space-y-1.5 pt-1 text-xs sm:text-sm">
                                  {q.options.map((opt) => (
                                    <li
                                      key={opt.key}
                                      style={{
                                        backgroundColor: themeTokens.cardBg,
                                        borderColor: themeTokens.border,
                                      }}
                                      className="flex items-start gap-2 rounded-lg border px-2.5 py-1.5 leading-snug"
                                    >
                                      <span className="font-bold">
                                        {opt.key}.
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        {opt.text}
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}

                              {group.questionType === "TFNG" ? (
                                <p
                                  style={{ color: themeTokens.inkMuted }}
                                  className="text-xs font-medium"
                                >
                                  Phương án: TRUE · FALSE · NOT GIVEN
                                </p>
                              ) : null}
                              {group.questionType === "YNNG" ? (
                                <p
                                  style={{ color: themeTokens.inkMuted }}
                                  className="text-xs font-medium"
                                >
                                  Phương án: YES · NO · NOT GIVEN
                                </p>
                              ) : null}
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid={`flag-question-${q.questionNumber}`}
                            aria-pressed={isFlagged}
                            aria-label={
                              isFlagged
                                ? `Bỏ gắn cờ câu ${q.questionNumber}`
                                : `Gắn cờ xem lại câu ${q.questionNumber}`
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleFlag(q.questionNumber);
                            }}
                            style={
                              isFlagged
                                ? {
                                    backgroundColor: themeTokens.flagBg,
                                    borderColor: themeTokens.flagBorder,
                                    color: themeTokens.flagInk,
                                  }
                                : {
                                    backgroundColor: themeTokens.cardBg,
                                    borderColor: themeTokens.border,
                                    color: themeTokens.inkMuted,
                                  }
                            }
                            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors hover:opacity-85 cursor-pointer"
                          >
                            <Flag
                              className={cn(
                                "h-3.5 w-3.5",
                                isFlagged && "fill-current",
                              )}
                              aria-hidden="true"
                            />
                            <span className="hidden sm:inline">
                              {isFlagged ? "Đã gắn cờ" : "Gắn cờ"}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </section>
  );
}