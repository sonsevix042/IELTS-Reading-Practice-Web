"use client";

import { AlertCircle, ArrowUp, Check, Flag } from "lucide-react";
import type { ReactNode, RefObject } from "react";
import {
  checkWordLimit,
  FONT_SIZE_CONFIG,
  getMcqMultiOptionPool,
  getMcqMultiSelectedKeys,
  getPassageAnsweredCount,
  getPassageQuestionRange,
  getSharedOptionUsageMap,
  isQuestionAnswered,
  type ExamFontSize,
  type ExamThemeTokens,
} from "@/lib/exam-workspace";
import {
  COMPLETION_QUESTION_TYPES,
  MATCHING_OPTION_QUESTION_TYPES,
  QUESTION_TYPE_META,
  type GroupBody,
  type SafePassageDTO,
  type SafeQuestionDTO,
  type SafeQuestionGroupDTO,
} from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface QuestionsPaneProps {
  passage: SafePassageDTO;
  activeQuestionNumber: number;
  flashQuestionNumber: number | null;
  flaggedQuestions: ReadonlySet<number>;
  answers: Record<number, string>;
  isSubmitted: boolean;
  isReady?: boolean;
  onAnswerChange: (questionNumber: number, value: string) => void;
  onToggleMcqMulti: (group: SafeQuestionGroupDTO, optionKey: string) => void;
  onToggleFlag: (questionNumber: number) => void;
  onSelectQuestion: (questionNumber: number) => void;
  themeTokens: ExamThemeTokens;
  fontSize: ExamFontSize;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onScrollPositionChange: (passageNumber: number, scrollTop: number) => void;
  headerTitleOverride?: string;
  headerSubtitle?: string;
  headerActionsSlot?: ReactNode;
  topBannerSlot?: ReactNode;
  scrollContainerTestId?: string;
  visibleQuestionNumbers?: ReadonlySet<number>;
  emptyFilterSlot?: ReactNode;
  renderQuestionHeaderBadge?: (
    q: SafeQuestionDTO,
    group: SafeQuestionGroupDTO,
  ) => ReactNode;
  renderQuestionFooter?: (
    q: SafeQuestionDTO,
    group: SafeQuestionGroupDTO,
  ) => ReactNode;
  readOnlyHint?: string;
}

function getInputColors(
  themeTokens: ExamThemeTokens,
  options: { active?: boolean; exceeded?: boolean } = {},
) {
  return {
    backgroundColor: themeTokens.inputBg,
    borderColor: options.exceeded
      ? themeTokens.warningBorder
      : options.active
        ? themeTokens.activeRing
        : themeTokens.inputBorder,
    color: themeTokens.inputInk,
    colorScheme: themeTokens.colorScheme,
  };
}

function renderInlineWithSlots(
  text: string,
  group: SafeQuestionGroupDTO,
  answers: Record<number, string>,
  activeQuestionNumber: number,
  controlsDisabled: boolean,
  isSubmitted: boolean,
  themeTokens: ExamThemeTokens,
  onSelectQuestion: (questionNumber: number) => void,
  onAnswerChange: (questionNumber: number, value: string) => void,
) {
  const parts = text.split(/(\{\{q\d+\}\})/g);
  const sharedOptions = group.sharedOptions ?? [];

  return parts.map((part, idx) => {
    const match = /^\{\{q(\d+)\}\}$/.exec(part);
    if (!match) {
      return <span key={idx}>{part}</span>;
    }

    const qNum = Number(match[1]);
    const isActive = qNum === activeQuestionNumber;
    const currentValue = answers[qNum] ?? "";
    const isAnswered = isQuestionAnswered(currentValue);
    const wl = COMPLETION_QUESTION_TYPES.has(group.questionType)
      ? checkWordLimit(currentValue, group.wordLimit)
      : null;
    const exceeded = wl?.exceeded ?? false;

    return (
      <span
        key={idx}
        data-slot-question={qNum}
        data-active={isActive ? "true" : "false"}
        style={{
          backgroundColor: isActive
            ? themeTokens.accentSoftBg
            : isAnswered
              ? themeTokens.answeredBg
              : themeTokens.mutedBg,
          borderColor: exceeded
            ? themeTokens.warningBorder
            : isActive
              ? themeTokens.activeRing
              : isAnswered
                ? themeTokens.answeredBorder
                : themeTokens.border,
        }}
        className="mx-1 my-0.5 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border px-1.5 py-0.5 align-middle"
      >
        <span
          style={
            isActive
              ? {
                  backgroundColor: themeTokens.accent,
                  color: themeTokens.accentInk,
                }
              : isAnswered
                ? {
                    backgroundColor: themeTokens.cardBg,
                    color: themeTokens.answeredInk,
                  }
                : {
                    backgroundColor: themeTokens.cardBg,
                    color: themeTokens.ink,
                  }
          }
          className="inline-flex h-5 min-w-[22px] shrink-0 items-center justify-center rounded px-1 text-[11px] font-bold tabular-nums"
        >
          {qNum}
        </span>

        {group.questionType === "SUMMARY_WORD_BANK" ? (
          <select
            data-testid={`slot-select-${qNum}`}
            aria-label={`Đáp án câu ${qNum}`}
            disabled={controlsDisabled}
            value={currentValue}
            onFocus={() => onSelectQuestion(qNum)}
            onChange={(e) => {
              onSelectQuestion(qNum);
              onAnswerChange(qNum, e.target.value);
            }}
            style={getInputColors(themeTokens, { active: isActive })}
            className={cn(
              "min-w-0 max-w-[160px] truncate rounded-md border px-2 py-1 text-xs font-semibold sm:max-w-[230px]",
              isSubmitted && "cursor-not-allowed opacity-75",
            )}
          >
            <option
              value=""
              style={{
                backgroundColor: themeTokens.inputBg,
                color: themeTokens.inputInk,
              }}
            >
              -- Chọn --
            </option>
            {sharedOptions.map((opt) => (
              <option
                key={opt.key}
                value={opt.key}
                style={{
                  backgroundColor: themeTokens.inputBg,
                  color: themeTokens.inputInk,
                }}
              >
                {opt.key} — {opt.text}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            data-testid={`slot-input-${qNum}`}
            aria-label={`Đáp án câu ${qNum}`}
            disabled={controlsDisabled}
            value={currentValue}
            placeholder={`Câu ${qNum}...`}
            onFocus={() => onSelectQuestion(qNum)}
            onChange={(e) => {
              onSelectQuestion(qNum);
              onAnswerChange(qNum, e.target.value);
            }}
            style={getInputColors(themeTokens, { active: isActive, exceeded })}
            className={cn(
              "min-w-[100px] w-32 max-w-full rounded-md border px-2 py-1 text-xs font-medium sm:w-44 sm:text-sm",
              isSubmitted && "cursor-not-allowed opacity-75",
            )}
          />
        )}
      </span>
    );
  });
}

function renderGroupBody(
  groupBody: GroupBody,
  group: SafeQuestionGroupDTO,
  answers: Record<number, string>,
  activeQuestionNumber: number,
  controlsDisabled: boolean,
  isSubmitted: boolean,
  themeTokens: ExamThemeTokens,
  onSelectQuestion: (questionNumber: number) => void,
  onAnswerChange: (questionNumber: number, value: string) => void,
) {
  const exceededWarnings = COMPLETION_QUESTION_TYPES.has(group.questionType)
    ? group.questions
        .map((q) => ({
          questionNumber: q.questionNumber,
          check: checkWordLimit(answers[q.questionNumber] ?? "", group.wordLimit),
        }))
        .filter((item) => item.check.exceeded)
    : [];

  return (
    <div className="space-y-2.5">
      {groupBody.kind === "paragraphs" ? (
        <div
          style={{
            backgroundColor: themeTokens.surfaceBg,
            borderColor: themeTokens.border,
          }}
          className="space-y-2.5 rounded-xl border p-3.5 text-sm leading-relaxed"
        >
          {groupBody.title ? (
            <h4 className="text-sm font-semibold">{groupBody.title}</h4>
          ) : null}
          {groupBody.blocks.map((block, idx) => (
            <p key={idx} className="leading-relaxed">
              {renderInlineWithSlots(
                block,
                group,
                answers,
                activeQuestionNumber,
                controlsDisabled,
                isSubmitted,
                themeTokens,
                onSelectQuestion,
                onAnswerChange,
              )}
            </p>
          ))}
        </div>
      ) : (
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
                        group,
                        answers,
                        activeQuestionNumber,
                        controlsDisabled,
                        isSubmitted,
                        themeTokens,
                        onSelectQuestion,
                        onAnswerChange,
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {exceededWarnings.length > 0 ? (
        <div className="space-y-1.5">
          {exceededWarnings.map((item) => (
            <p
              key={item.questionNumber}
              role="status"
              data-testid={`slot-word-limit-warning-${item.questionNumber}`}
              style={{
                backgroundColor: themeTokens.warningBg,
                borderColor: themeTokens.warningBorder,
                color: themeTokens.warningInk,
              }}
              className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-medium leading-snug"
            >
              <AlertCircle
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
                aria-hidden="true"
              />
              <span>
                Câu {item.questionNumber}: Đã nhập {item.check.wordCount}/
                {item.check.wordLimit} từ — vượt giới hạn{" "}
                {item.check.wordLimit} từ (từ nối gạch ngang như well-known
                tính 1 từ).
              </span>
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function renderPromptContent(
  q: SafeQuestionDTO,
  group: SafeQuestionGroupDTO,
  currentValue: string,
  isActive: boolean,
  exceeded: boolean,
  controlsDisabled: boolean,
  isSubmitted: boolean,
  themeTokens: ExamThemeTokens,
  onSelectQuestion: (questionNumber: number) => void,
  onAnswerChange: (questionNumber: number, value: string) => void,
) {
  const hasInlineBlank =
    group.questionType === "FILL_BLANK" &&
    !group.groupBody &&
    /_{3,}/.test(q.prompt);

  if (!hasInlineBlank) {
    return <p className="leading-relaxed font-medium">{q.prompt}</p>;
  }

  const match = /_{3,}/.exec(q.prompt);
  if (!match) {
    return <p className="leading-relaxed font-medium">{q.prompt}</p>;
  }

  const before = q.prompt.slice(0, match.index);
  const after = q.prompt.slice(match.index + match[0].length);

  return (
    <p className="leading-relaxed font-medium">
      <span>{before}</span>
      <input
        type="text"
        data-testid={`question-input-${q.questionNumber}`}
        aria-label={`Nhập đáp án câu ${q.questionNumber}`}
        disabled={controlsDisabled}
        value={currentValue}
        placeholder={`Câu ${q.questionNumber}...`}
        onFocus={() => onSelectQuestion(q.questionNumber)}
        onChange={(e) => {
          onSelectQuestion(q.questionNumber);
          onAnswerChange(q.questionNumber, e.target.value);
        }}
        style={getInputColors(themeTokens, { active: isActive, exceeded })}
        className={cn(
          "mx-1.5 my-0.5 inline-block min-w-[110px] w-40 max-w-full rounded-md border px-2.5 py-1 text-sm font-medium align-baseline sm:w-48",
          isSubmitted && "cursor-not-allowed opacity-75",
        )}
      />
      <span>{after}</span>
    </p>
  );
}

export function QuestionsPane({
  passage,
  activeQuestionNumber,
  flashQuestionNumber,
  flaggedQuestions,
  answers,
  isSubmitted,
  isReady = true,
  onAnswerChange,
  onToggleMcqMulti,
  onToggleFlag,
  onSelectQuestion,
  themeTokens,
  fontSize,
  scrollContainerRef,
  onScrollPositionChange,
  headerTitleOverride,
  headerSubtitle,
  headerActionsSlot,
  topBannerSlot,
  scrollContainerTestId,
  visibleQuestionNumbers,
  emptyFilterSlot,
  renderQuestionHeaderBadge,
  renderQuestionFooter,
  readOnlyHint,
}: QuestionsPaneProps) {
  const controlsDisabled = isSubmitted || !isReady;
  const range = getPassageQuestionRange(passage);
  const passageStats = getPassageAnsweredCount(passage, answers);
  const flaggedCount = range.questionNumbers.filter((n) =>
    flaggedQuestions.has(n),
  ).length;
  const questionFontPx = Math.min(FONT_SIZE_CONFIG[fontSize].px - 1, 18);

  const visibleGroups = passage.questionGroups
    .map((group) => ({
      group,
      visibleQuestions: visibleQuestionNumbers
        ? group.questions.filter((q) =>
            visibleQuestionNumbers.has(q.questionNumber),
          )
        : group.questions,
    }))
    .filter((entry) => entry.visibleQuestions.length > 0);

  const jumpToSlot = (qNum: number) => {
    onSelectQuestion(qNum);
    const root = scrollContainerRef.current ?? document;
    const slotEl = root.querySelector<HTMLElement>(
      `[data-slot-question="${qNum}"]`,
    );
    if (!slotEl) return;
    slotEl.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!isSubmitted) {
      const control = slotEl.querySelector<HTMLElement>("input, select");
      control?.focus({ preventScroll: true });
    }
  };

  const jumpToMcqMultiGroup = (startQ: number) => {
    const groupEl = document.getElementById(`mcq-multi-group-${startQ}`);
    groupEl?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <section
      aria-label={headerTitleOverride ?? `Câu hỏi Passage ${passage.passageNumber}`}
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
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5 text-xs"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2 font-bold tabular-nums">
          <span>
            {headerTitleOverride ??
              `Câu hỏi Passage ${passage.passageNumber} (${range.startQuestion}–${range.endQuestion})`}
          </span>
          {headerSubtitle ? (
            <span
              style={{ color: themeTokens.inkMuted }}
              className="truncate font-medium"
            >
              {headerSubtitle}
            </span>
          ) : null}
        </div>
        {headerActionsSlot ?? (
          <div
            style={{ color: themeTokens.inkMuted }}
            className="flex items-center gap-3 font-medium tabular-nums"
          >
            <span>
              Đã làm: {passageStats.answered}/{passageStats.total} câu
            </span>
            <span>Đã gắn cờ: {flaggedCount} câu</span>
          </div>
        )}
      </div>

      <div
        ref={scrollContainerRef}
        data-testid={scrollContainerTestId ?? "questions-scroll-container"}
        onScroll={(e) =>
          onScrollPositionChange(
            passage.passageNumber,
            e.currentTarget.scrollTop,
          )
        }
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3.5 py-4 sm:px-5 sm:py-5"
      >
        <div className="mx-auto max-w-3xl space-y-5 pb-10">
          {topBannerSlot}
          {isSubmitted && readOnlyHint ? (
            <p
              style={{
                backgroundColor: themeTokens.mutedBg,
                borderColor: themeTokens.border,
                color: themeTokens.inkMuted,
              }}
              className="rounded-lg border px-3 py-2 text-xs font-medium"
            >
              {readOnlyHint}
            </p>
          ) : null}
          {visibleQuestionNumbers !== undefined && visibleGroups.length === 0 ? (
            emptyFilterSlot ?? null
          ) : null}
          {visibleGroups.map(({ group, visibleQuestions }) => {
            const typeMeta = QUESTION_TYPE_META[group.questionType];
            const isMatchingGroup = MATCHING_OPTION_QUESTION_TYPES.has(
              group.questionType,
            );
            const isCompletionGroup = COMPLETION_QUESTION_TYPES.has(
              group.questionType,
            );
            const usageMap = getSharedOptionUsageMap(group, answers);
            const mcqMultiPool =
              group.questionType === "MCQ_MULTI"
                ? getMcqMultiOptionPool(group)
                : [];
            const mcqMultiSelected =
              group.questionType === "MCQ_MULTI"
                ? getMcqMultiSelectedKeys(group, answers)
                : [];
            const mcqMultiLimit = Math.max(
              1,
              group.multiSelectCount ?? group.questions.length,
            );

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
                    <div className="space-y-1">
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
                      <p
                        style={{ color: themeTokens.inkMuted }}
                        className="text-[11px] leading-snug"
                      >
                        Quy tắc đếm từ chuẩn IELTS: tách theo khoảng trắng sau
                        trim; từ nối gạch ngang như <em>well-known</em> tính 1
                        từ.
                      </p>
                    </div>
                  ) : null}
                </div>

                {group.sharedOptions &&
                group.sharedOptions.length > 0 &&
                group.questionType !== "MCQ_MULTI" ? (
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
                      {group.questionType === "SUMMARY_WORD_BANK"
                        ? `Word Bank (${group.sharedOptions.length})`
                        : `Danh sách lựa chọn (${group.sharedOptions.length})`}
                    </p>
                    <ul
                      className={cn(
                        "grid gap-1.5 text-xs sm:text-sm",
                        group.questionType === "SUMMARY_WORD_BANK" ||
                          group.questionType === "MATCHING_INFORMATION"
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-1",
                      )}
                    >
                      {group.sharedOptions.map((opt) => {
                        const usedBy =
                          usageMap.get(opt.key.trim().toUpperCase()) ?? [];
                        const isUsed = usedBy.length > 0;
                        return (
                          <li
                            key={opt.key}
                            data-option-key={opt.key}
                            data-option-used={isUsed ? "true" : "false"}
                            style={
                              isUsed && isMatchingGroup
                                ? {
                                    backgroundColor: themeTokens.accentSoftBg,
                                    borderColor: themeTokens.accentSoftBorder,
                                  }
                                : {
                                    borderColor: "transparent",
                                  }
                            }
                            className="flex flex-wrap items-start justify-between gap-2 rounded-lg border px-2 py-1 leading-relaxed transition-colors"
                          >
                            <div className="flex min-w-0 flex-1 items-start gap-2">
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
                            </div>

                            {isUsed && isMatchingGroup ? (
                              <span
                                style={{
                                  backgroundColor: themeTokens.cardBg,
                                  borderColor: themeTokens.accentSoftBorder,
                                  color:
                                    themeTokens.id === "dark"
                                      ? "#7ADFD6"
                                      : themeTokens.accent,
                                }}
                                className="shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-semibold tabular-nums"
                              >
                                Đã dùng: Câu {usedBy.join(", ")}
                              </span>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : null}

                {group.questionType === "MCQ_MULTI" && mcqMultiPool.length > 0 ? (
                  <div
                    id={`mcq-multi-group-${group.startQuestion}`}
                    style={{
                      backgroundColor: themeTokens.surfaceBg,
                      borderColor: themeTokens.border,
                    }}
                    className="space-y-3 rounded-xl border p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold tabular-nums">
                        Chọn đúng {mcqMultiLimit} đáp án (
                        {mcqMultiSelected.length}/{mcqMultiLimit} đã chọn)
                      </span>
                      {mcqMultiSelected.length >= mcqMultiLimit ? (
                        <span
                          style={{
                            color:
                              themeTokens.id === "dark"
                                ? "#7ADFD6"
                                : themeTokens.accent,
                          }}
                          className="text-[11px] font-semibold"
                        >
                          Đã chọn đủ {mcqMultiLimit}/{mcqMultiLimit} — bỏ chọn 1
                          phương án để thay đổi
                        </span>
                      ) : null}
                    </div>

                    <div className="space-y-2">
                      {mcqMultiPool.map((opt) => {
                        const isChecked = mcqMultiSelected.includes(opt.key);
                        const isAtCap =
                          !isChecked &&
                          mcqMultiSelected.length >= mcqMultiLimit;
                        const disabled = controlsDisabled || isAtCap;
                        const dimDisabled = isSubmitted || isAtCap;

                        return (
                          <label
                            key={opt.key}
                            style={
                              isChecked
                                ? {
                                    backgroundColor: themeTokens.answeredBg,
                                    borderColor: themeTokens.answeredBorder,
                                    color: themeTokens.answeredInk,
                                  }
                                : {
                                    backgroundColor: themeTokens.cardBg,
                                    borderColor: themeTokens.border,
                                    color: themeTokens.ink,
                                  }
                            }
                            className={cn(
                              "flex items-start gap-2.5 rounded-lg border px-3 py-2 text-xs leading-snug transition-colors sm:text-sm",
                              dimDisabled
                                ? "cursor-not-allowed opacity-65"
                                : "cursor-pointer hover:opacity-90",
                            )}
                          >
                            <input
                              type="checkbox"
                              data-testid={`mcq-multi-${group.startQuestion}-${opt.key}`}
                              checked={isChecked}
                              disabled={disabled}
                              onChange={() => {
                                onSelectQuestion(group.startQuestion);
                                onToggleMcqMulti(group, opt.key);
                              }}
                              style={{
                                accentColor:
                                  themeTokens.id === "dark"
                                    ? "#2DD4BF"
                                    : themeTokens.accent,
                                colorScheme: themeTokens.colorScheme,
                              }}
                              className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer disabled:cursor-not-allowed"
                            />
                            <span className="font-bold">{opt.key}.</span>
                            <span className="min-w-0 flex-1">{opt.text}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {group.groupBody
                  ? renderGroupBody(
                      group.groupBody,
                      group,
                      answers,
                      activeQuestionNumber,
                      controlsDisabled,
                      isSubmitted,
                      themeTokens,
                      onSelectQuestion,
                      onAnswerChange,
                    )
                  : null}

                <div className="space-y-2.5">
                  {visibleQuestions.map((q) => {
                    const isActive = activeQuestionNumber === q.questionNumber;
                    const isFlagged = flaggedQuestions.has(q.questionNumber);
                    const isFlashing = flashQuestionNumber === q.questionNumber;
                    const currentValue = answers[q.questionNumber] ?? "";
                    const isAnswered = isQuestionAnswered(currentValue);
                    const wordCheck = isCompletionGroup
                      ? checkWordLimit(currentValue, group.wordLimit)
                      : null;
                    const hasGroupSlot = Boolean(group.groupBody);
                    const hasInlinePromptBlank =
                      group.questionType === "FILL_BLANK" &&
                      !group.groupBody &&
                      /_{3,}/.test(q.prompt);
                    const headerBadge = renderQuestionHeaderBadge
                      ? renderQuestionHeaderBadge(q, group)
                      : null;
                    const footerNode = renderQuestionFooter
                      ? renderQuestionFooter(q, group)
                      : null;

                    return (
                      <div
                        key={q.id}
                        id={`question-${q.questionNumber}`}
                        data-question-number={q.questionNumber}
                        data-active={isActive ? "true" : "false"}
                        data-flagged={isFlagged ? "true" : "false"}
                        data-answered={isAnswered ? "true" : "false"}
                        data-flash={isFlashing ? "true" : "false"}
                        onClick={() => onSelectQuestion(q.questionNumber)}
                        style={{
                          backgroundColor: isActive
                            ? themeTokens.accentSoftBg
                            : themeTokens.surfaceBg,
                          borderColor: isFlashing
                            ? themeTokens.flagBorder
                            : isActive
                              ? themeTokens.activeRing
                              : isAnswered
                                ? themeTokens.answeredBorder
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
                                  : isAnswered
                                    ? {
                                        backgroundColor: themeTokens.answeredBg,
                                        color: themeTokens.answeredInk,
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

                            <div className="min-w-0 flex-1 space-y-2.5">
                              {headerBadge}
                              {renderPromptContent(
                                q,
                                group,
                                currentValue,
                                isActive,
                                wordCheck?.exceeded ?? false,
                                controlsDisabled,
                                isSubmitted,
                                themeTokens,
                                onSelectQuestion,
                                onAnswerChange,
                              )}

                              {hasGroupSlot ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span style={{ color: themeTokens.inkMuted }}>
                                    Đồng bộ trực tiếp với ô Câu{" "}
                                    {q.questionNumber} phía trên
                                  </span>
                                  <button
                                    type="button"
                                    data-testid={`jump-to-slot-${q.questionNumber}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      jumpToSlot(q.questionNumber);
                                    }}
                                    style={{
                                      color:
                                        themeTokens.id === "dark"
                                          ? "#7ADFD6"
                                          : themeTokens.accent,
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline cursor-pointer"
                                  >
                                    <ArrowUp
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    <span>Lên ô Câu {q.questionNumber}</span>
                                  </button>
                                </div>
                              ) : null}

                              {isCompletionGroup && !hasInlinePromptBlank ? (
                                <input
                                  type="text"
                                  data-testid={`question-input-${q.questionNumber}`}
                                  aria-label={`Nhập đáp án câu ${q.questionNumber}`}
                                  disabled={controlsDisabled}
                                  value={currentValue}
                                  placeholder={`Nhập đáp án câu ${q.questionNumber}...`}
                                  onFocus={() =>
                                    onSelectQuestion(q.questionNumber)
                                  }
                                  onChange={(e) => {
                                    onSelectQuestion(q.questionNumber);
                                    onAnswerChange(
                                      q.questionNumber,
                                      e.target.value,
                                    );
                                  }}
                                  style={getInputColors(themeTokens, {
                                    active: isActive,
                                    exceeded: wordCheck?.exceeded ?? false,
                                  })}
                                  className={cn(
                                    "w-full min-w-0 max-w-full rounded-lg border px-3 py-2 text-sm font-medium",
                                    isSubmitted &&
                                      "cursor-not-allowed opacity-75",
                                  )}
                                />
                              ) : null}

                              {wordCheck?.exceeded ? (
                                <p
                                  role="status"
                                  data-testid={`word-limit-warning-${q.questionNumber}`}
                                  style={{
                                    backgroundColor: themeTokens.warningBg,
                                    borderColor: themeTokens.warningBorder,
                                    color: themeTokens.warningInk,
                                  }}
                                  className="flex items-start gap-2 rounded-lg border px-3 py-2 text-xs font-medium leading-snug"
                                >
                                  <AlertCircle
                                    className="mt-0.5 h-3.5 w-3.5 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span>
                                    Đã nhập {wordCheck.wordCount}/
                                    {wordCheck.wordLimit} từ — vượt giới hạn{" "}
                                    {wordCheck.wordLimit} từ (từ nối gạch ngang
                                    như well-known tính 1 từ).
                                  </span>
                                </p>
                              ) : null}

                              {group.questionType === "TFNG" ||
                              group.questionType === "YNNG" ? (
                                <div
                                  role="group"
                                  aria-label={`Chọn đáp án cho câu ${q.questionNumber}`}
                                  className="flex flex-wrap gap-2"
                                >
                                  {(group.questionType === "TFNG"
                                    ? (["TRUE", "FALSE", "NOT GIVEN"] as const)
                                    : (["YES", "NO", "NOT GIVEN"] as const)
                                  ).map((optValue) => {
                                    const isSelected =
                                      currentValue.toUpperCase() === optValue;
                                    return (
                                      <button
                                        key={optValue}
                                        type="button"
                                        data-testid={`choice-${q.questionNumber}-${optValue}`}
                                        aria-pressed={isSelected}
                                        disabled={controlsDisabled}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelectQuestion(q.questionNumber);
                                          onAnswerChange(
                                            q.questionNumber,
                                            isSelected ? "" : optValue,
                                          );
                                        }}
                                        style={
                                          isSelected
                                            ? {
                                                backgroundColor:
                                                  themeTokens.accent,
                                                borderColor:
                                                  themeTokens.activeRing,
                                                color: themeTokens.accentInk,
                                              }
                                            : {
                                                backgroundColor:
                                                  themeTokens.cardBg,
                                                borderColor: themeTokens.border,
                                                color: themeTokens.ink,
                                              }
                                        }
                                        className={cn(
                                          "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold tracking-wide transition-colors hover:opacity-90 cursor-pointer",
                                          isSubmitted &&
                                            "cursor-not-allowed opacity-65",
                                        )}
                                      >
                                        {isSelected ? (
                                          <Check
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                          />
                                        ) : null}
                                        <span>{optValue}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : null}

                              {group.questionType === "MCQ_SINGLE" &&
                              q.options &&
                              q.options.length > 0 ? (
                                <div
                                  role="group"
                                  aria-label={`Chọn phương án cho câu ${q.questionNumber}`}
                                  className="space-y-1.5 pt-0.5 text-xs sm:text-sm"
                                >
                                  {q.options.map((opt) => {
                                    const isSelected =
                                      currentValue.toUpperCase() ===
                                      opt.key.toUpperCase();
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        data-testid={`choice-${q.questionNumber}-${opt.key}`}
                                        aria-pressed={isSelected}
                                        disabled={controlsDisabled}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelectQuestion(q.questionNumber);
                                          onAnswerChange(
                                            q.questionNumber,
                                            isSelected ? "" : opt.key,
                                          );
                                        }}
                                        style={
                                          isSelected
                                            ? {
                                                backgroundColor:
                                                  themeTokens.answeredBg,
                                                borderColor:
                                                  themeTokens.answeredBorder,
                                                color: themeTokens.answeredInk,
                                              }
                                            : {
                                                backgroundColor:
                                                  themeTokens.cardBg,
                                                borderColor: themeTokens.border,
                                                color: themeTokens.ink,
                                              }
                                        }
                                        className={cn(
                                          "flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left leading-snug transition-colors hover:opacity-90 cursor-pointer",
                                          isSubmitted &&
                                            "cursor-not-allowed opacity-65",
                                        )}
                                      >
                                        <span className="font-bold">
                                          {opt.key}.
                                        </span>
                                        <span className="min-w-0 flex-1">
                                          {opt.text}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : null}

                              {group.questionType === "MCQ_MULTI" ? (
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span
                                    style={
                                      isAnswered
                                        ? {
                                            backgroundColor:
                                              themeTokens.answeredBg,
                                            borderColor:
                                              themeTokens.answeredBorder,
                                            color: themeTokens.answeredInk,
                                          }
                                        : {
                                            backgroundColor: themeTokens.cardBg,
                                            borderColor: themeTokens.border,
                                            color: themeTokens.inkMuted,
                                          }
                                    }
                                    className="inline-flex items-center rounded-md border px-2 py-0.5 font-semibold"
                                  >
                                    {isAnswered
                                      ? `Phương án gán: ${currentValue}`
                                      : "Chưa chọn đáp án"}
                                  </span>
                                  <button
                                    type="button"
                                    data-testid={`jump-to-mcq-multi-${q.questionNumber}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      jumpToMcqMultiGroup(group.startQuestion);
                                    }}
                                    style={{
                                      color:
                                        themeTokens.id === "dark"
                                          ? "#7ADFD6"
                                          : themeTokens.accent,
                                    }}
                                    className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline cursor-pointer"
                                  >
                                    <ArrowUp
                                      className="h-3 w-3"
                                      aria-hidden="true"
                                    />
                                    <span>
                                      Lên cụm chọn đáp án{" "}
                                      {group.startQuestion}–{group.endQuestion}
                                    </span>
                                  </button>
                                </div>
                              ) : null}

                              {group.questionType === "MATCHING_INFORMATION" &&
                              group.sharedOptions &&
                              group.sharedOptions.length > 0 ? (
                                <div
                                  role="group"
                                  aria-label={`Chọn đoạn văn cho câu ${q.questionNumber}`}
                                  className="flex flex-wrap gap-1.5"
                                >
                                  {group.sharedOptions.map((opt) => {
                                    const isSelected =
                                      currentValue.toUpperCase() ===
                                      opt.key.toUpperCase();
                                    return (
                                      <button
                                        key={opt.key}
                                        type="button"
                                        data-testid={`choice-${q.questionNumber}-${opt.key}`}
                                        aria-pressed={isSelected}
                                        disabled={controlsDisabled}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelectQuestion(q.questionNumber);
                                          onAnswerChange(
                                            q.questionNumber,
                                            isSelected ? "" : opt.key,
                                          );
                                        }}
                                        style={
                                          isSelected
                                            ? {
                                                backgroundColor:
                                                  themeTokens.accent,
                                                borderColor:
                                                  themeTokens.activeRing,
                                                color: themeTokens.accentInk,
                                              }
                                            : {
                                                backgroundColor:
                                                  themeTokens.cardBg,
                                                borderColor: themeTokens.border,
                                                color: themeTokens.ink,
                                              }
                                        }
                                        className={cn(
                                          "inline-flex h-8 min-w-[36px] items-center justify-center rounded-lg border px-2.5 text-xs font-bold transition-colors hover:opacity-90 cursor-pointer",
                                          isSubmitted &&
                                            "cursor-not-allowed opacity-65",
                                        )}
                                      >
                                        {opt.key}
                                      </button>
                                    );
                                  })}
                                </div>
                              ) : null}

                              {(group.questionType === "MATCHING_HEADINGS" ||
                                group.questionType === "MATCHING_FEATURES" ||
                                group.questionType ===
                                  "MATCHING_SENTENCE_ENDINGS" ||
                                group.questionType === "SUMMARY_WORD_BANK") &&
                              group.sharedOptions &&
                              group.sharedOptions.length > 0 ? (
                                <select
                                  data-testid={`question-select-${q.questionNumber}`}
                                  aria-label={`Chọn đáp án cho câu ${q.questionNumber}`}
                                  disabled={controlsDisabled}
                                  value={currentValue}
                                  onFocus={() =>
                                    onSelectQuestion(q.questionNumber)
                                  }
                                  onChange={(e) => {
                                    onSelectQuestion(q.questionNumber);
                                    onAnswerChange(
                                      q.questionNumber,
                                      e.target.value,
                                    );
                                  }}
                                  style={getInputColors(themeTokens, {
                                    active: isActive,
                                  })}
                                  className={cn(
                                    "w-full min-w-0 max-w-full rounded-lg border px-3 py-2 text-xs font-medium sm:text-sm",
                                    isSubmitted &&
                                      "cursor-not-allowed opacity-75",
                                  )}
                                >
                                  <option
                                    value=""
                                    style={{
                                      backgroundColor: themeTokens.inputBg,
                                      color: themeTokens.inputInk,
                                    }}
                                  >
                                    {group.questionType === "MATCHING_HEADINGS"
                                      ? "-- Chọn tiêu đề --"
                                      : group.questionType ===
                                          "SUMMARY_WORD_BANK"
                                        ? "-- Chọn từ --"
                                        : "-- Chọn phương án --"}
                                  </option>
                                  {group.sharedOptions.map((opt) => {
                                    const otherUsers = (
                                      usageMap.get(
                                        opt.key.trim().toUpperCase(),
                                      ) ?? []
                                    ).filter((n) => n !== q.questionNumber);
                                    return (
                                      <option
                                        key={opt.key}
                                        value={opt.key}
                                        style={{
                                          backgroundColor: themeTokens.inputBg,
                                          color: themeTokens.inputInk,
                                        }}
                                      >
                                        {opt.key} — {opt.text}
                                        {otherUsers.length > 0
                                          ? ` (đã dùng: Câu ${otherUsers.join(", ")})`
                                          : ""}
                                      </option>
                                    );
                                  })}
                                </select>
                              ) : null}
                            </div>
                          </div>

                          <button
                            type="button"
                            data-testid={`flag-question-${q.questionNumber}`}
                            aria-pressed={isFlagged}
                            disabled={controlsDisabled}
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
                            className={cn(
                              "inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold transition-colors hover:opacity-85 cursor-pointer",
                              isSubmitted && "cursor-not-allowed opacity-60",
                            )}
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
                        {footerNode ? (
                          <div
                            style={{ borderColor: themeTokens.border }}
                            className="mt-3 border-t pt-3"
                          >
                            {footerNode}
                          </div>
                        ) : null}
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
