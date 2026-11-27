"use client";

import {
  AlertTriangle,
  BookOpenText,
  CheckCircle2,
  Flag,
  HelpCircle,
  Info,
  MapPin,
  XCircle,
} from "lucide-react";
import { type RefObject, useMemo } from "react";
import type { LocatedQuestionEvidence } from "@/lib/evidence-locator";
import type { ExamThemeTokens } from "@/lib/exam-theme";
import {
  QUESTION_TYPE_META,
  type QuestionGradingStatus,
  type ReviewPassageDTO,
  type ReviewQuestionDetail,
} from "@/lib/ielts-types";

export type ReviewAnswerFilter =
  | "ALL"
  | "INCORRECT"
  | "UNANSWERED"
  | "FLAGGED";

interface ReviewQuestionsPaneProps {
  passages: ReviewPassageDTO[];
  questions: ReviewQuestionDetail[];
  totalQuestions: number;
  incorrectCount: number;
  unansweredCount: number;
  flaggedCount: number;
  activeFilter: ReviewAnswerFilter;
  onFilterChange: (filter: ReviewAnswerFilter) => void;
  locatedEvidenceByQuestion: ReadonlyMap<number, LocatedQuestionEvidence>;
  activeEvidenceQuestionNumber: number | null;
  flashReviewQuestionNumber: number | null;
  themeTokens: ExamThemeTokens;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onScrollPositionChange: (scrollTop: number) => void;
  onLocateEvidence: (questionNumber: number) => void;
}

function getStatusStyles(
  status: QuestionGradingStatus,
  tokens: ExamThemeTokens,
): { bg: string; border: string; ink: string; label: string } {
  if (status === "CORRECT") {
    return {
      bg: tokens.answeredBg,
      border: tokens.answeredBorder,
      ink: tokens.answeredInk,
      label: "Đúng",
    };
  }
  if (status === "INCORRECT") {
    return tokens.id === "dark"
      ? {
          bg: "#3D1820",
          border: "#F87171",
          ink: "#FECACA",
          label: "Sai",
        }
      : {
          bg: "#FDECEC",
          border: "#E5A0A4",
          ink: "#8C2D38",
          label: "Sai",
        };
  }
  return {
    bg: tokens.mutedBg,
    border: tokens.border,
    ink: tokens.inkMuted,
    label: "Bỏ trống",
  };
}

function resolveAnswerWithOptionText(
  rawKey: string,
  q: ReviewQuestionDetail,
): { key: string; optionText: string | null; formatted: string } {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    return { key: "", optionText: null, formatted: "" };
  }
  const pool = [...(q.options ?? []), ...(q.sharedOptions ?? [])];
  const matched = pool.find(
    (opt) => opt.key.trim().toUpperCase() === trimmed.toUpperCase(),
  );
  if (matched) {
    return {
      key: matched.key,
      optionText: matched.text,
      formatted: `${matched.key} — ${matched.text}`,
    };
  }
  return {
    key: trimmed,
    optionText: null,
    formatted: trimmed,
  };
}

export function matchesReviewFilter(
  q: ReviewQuestionDetail,
  filter: ReviewAnswerFilter,
): boolean {
  if (filter === "INCORRECT") return q.status === "INCORRECT";
  if (filter === "UNANSWERED") return q.status === "UNANSWERED";
  if (filter === "FLAGGED") return q.isFlagged;
  return true;
}

export function ReviewQuestionsPane({
  passages,
  questions,
  totalQuestions,
  incorrectCount,
  unansweredCount,
  flaggedCount,
  activeFilter,
  onFilterChange,
  locatedEvidenceByQuestion,
  activeEvidenceQuestionNumber,
  flashReviewQuestionNumber,
  themeTokens,
  scrollContainerRef,
  onScrollPositionChange,
  onLocateEvidence,
}: ReviewQuestionsPaneProps) {
  const passageTitleByNumber = useMemo(() => {
    const map = new Map<number, string>();
    for (const p of passages) {
      map.set(p.passageNumber, p.title);
    }
    return map;
  }, [passages]);

  const filteredQuestions = useMemo(
    () => questions.filter((q) => matchesReviewFilter(q, activeFilter)),
    [questions, activeFilter],
  );

  const filterOptions: Array<{
    key: ReviewAnswerFilter;
    testId: string;
    label: string;
    count: number;
  }> = [
    {
      key: "ALL",
      testId: "review-filter-all",
      label: "Tất cả",
      count: totalQuestions,
    },
    {
      key: "INCORRECT",
      testId: "review-filter-incorrect",
      label: "Chỉ câu sai",
      count: incorrectCount,
    },
    {
      key: "UNANSWERED",
      testId: "review-filter-unanswered",
      label: "Bỏ trống",
      count: unansweredCount,
    },
    {
      key: "FLAGGED",
      testId: "review-filter-flagged",
      label: "Gắn cờ",
      count: flaggedCount,
    },
  ];

  const isMultiPassage = passages.length > 1;

  return (
    <section
      aria-label="Danh sách câu hỏi và giải thích chi tiết"
      style={{
        backgroundColor: themeTokens.surfaceBg,
        color: themeTokens.ink,
      }}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Filter Header */}
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="shrink-0 border-b px-2.5 py-1.5 sm:px-4 sm:py-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div
            role="group"
            aria-label="Lọc danh sách câu hỏi giải thích"
            className="flex min-w-0 flex-1 flex-wrap items-center gap-1 sm:gap-1.5"
          >
            {filterOptions.map((opt) => {
              const active = activeFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-testid={opt.testId}
                  aria-pressed={active}
                  onClick={() => onFilterChange(opt.key)}
                  style={
                    active
                      ? {
                          backgroundColor: themeTokens.accent,
                          borderColor: themeTokens.accent,
                          color: themeTokens.accentInk,
                        }
                      : {
                          backgroundColor: themeTokens.surfaceBg,
                          borderColor: themeTokens.border,
                          color: themeTokens.inkMuted,
                        }
                  }
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-1.5 text-[11px] font-semibold whitespace-nowrap transition-opacity hover:opacity-90 cursor-pointer tabular-nums sm:h-8 sm:gap-1.5 sm:px-2.5 sm:text-xs"
                >
                  <span>{opt.label}</span>
                  <span
                    style={
                      active
                        ? {
                            backgroundColor: "rgba(255,255,255,0.22)",
                            color: themeTokens.accentInk,
                          }
                        : {
                            backgroundColor: themeTokens.cardBg,
                            color: themeTokens.ink,
                          }
                    }
                    className="rounded px-1 py-0.5 text-[10px] font-bold sm:px-1.5 sm:text-[11px]"
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          <span
            style={{ color: themeTokens.inkMuted }}
            className="shrink-0 text-[11px] font-medium tabular-nums sm:text-xs"
          >
            <span className="hidden sm:inline">Hiển thị </span>
            <strong style={{ color: themeTokens.ink }}>
              {filteredQuestions.length}
            </strong>
            /{totalQuestions}
            <span className="hidden sm:inline"> câu</span>
          </span>
        </div>
      </div>

      {/* Scrollable Review Question Cards */}
      <div
        ref={scrollContainerRef}
        data-testid="review-questions-scroll-container"
        onScroll={(e) => onScrollPositionChange(e.currentTarget.scrollTop)}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-5"
      >
        {filteredQuestions.length === 0 ? (
          <div
            data-testid="review-filter-empty"
            style={{
              backgroundColor: themeTokens.cardBg,
              borderColor: themeTokens.border,
              color: themeTokens.ink,
            }}
            className="mx-auto max-w-xl rounded-2xl border border-dashed px-5 py-10 text-center"
          >
            <p className="text-sm font-semibold">
              Không có câu hỏi nào thuộc nhóm lọc này.
            </p>
            <p
              style={{ color: themeTokens.inkMuted }}
              className="mt-1 text-xs"
            >
              Chuyển về chế độ &ldquo;Tất cả&rdquo; để xem lại toàn bộ giải
              thích và dẫn chứng.
            </p>
            <button
              type="button"
              data-testid="review-filter-reset-all"
              onClick={() => onFilterChange("ALL")}
              style={{
                backgroundColor: themeTokens.accent,
                color: themeTokens.accentInk,
              }}
              className="mt-4 inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold cursor-pointer hover:opacity-90"
            >
              Xem tất cả câu hỏi
            </button>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-4 pb-8">
            {filteredQuestions.map((q, idx) => {
              const prevPassage =
                idx > 0 ? filteredQuestions[idx - 1].passageNumber : null;
              const showPassageBanner =
                isMultiPassage && q.passageNumber !== prevPassage;
              const statusTone = getStatusStyles(q.status, themeTokens);
              const typeMeta = QUESTION_TYPE_META[q.questionType];
              const loc = locatedEvidenceByQuestion.get(q.questionNumber);
              const isActiveEvidence =
                activeEvidenceQuestionNumber === q.questionNumber;
              const isFlashing =
                flashReviewQuestionNumber === q.questionNumber;

              const userDisplay = q.isUnanswered
                ? null
                : resolveAnswerWithOptionText(q.userAnswer, q);

              const primaryAcceptedList =
                q.groupAcceptedAnswers && q.groupAcceptedAnswers.length > 0
                  ? q.groupAcceptedAnswers.map((key) =>
                      resolveAnswerWithOptionText(key, q),
                    )
                  : q.acceptedAnswers.length > 0
                    ? [resolveAnswerWithOptionText(q.acceptedAnswers[0], q)]
                    : [];

              const extraVariants =
                q.groupAcceptedAnswers === null && q.acceptedAnswers.length > 1
                  ? q.acceptedAnswers.slice(1)
                  : [];

              const paragraphLabelDisplay =
                loc?.paragraphLabel ?? q.evidenceParagraphLabel;

              return (
                <div key={q.questionNumber} className="space-y-3">
                  {showPassageBanner ? (
                    <div
                      style={{
                        backgroundColor: themeTokens.mutedBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.ink,
                      }}
                      className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold"
                    >
                      <span className="tabular-nums">
                        Passage {q.passageNumber}
                      </span>
                      <span
                        style={{ color: themeTokens.inkMuted }}
                        className="min-w-0 truncate font-normal"
                      >
                        {passageTitleByNumber.get(q.passageNumber) ?? ""}
                      </span>
                    </div>
                  ) : null}

                  <article
                    id={`review-question-${q.questionNumber}`}
                    data-testid={`review-question-card-${q.questionNumber}`}
                    data-status={q.status}
                    data-flagged={q.isFlagged ? "true" : "false"}
                    data-active-evidence={isActiveEvidence ? "true" : "false"}
                    data-flash={isFlashing ? "true" : "false"}
                    style={{
                      backgroundColor: themeTokens.cardBg,
                      borderColor: isActiveEvidence
                        ? themeTokens.evidence.border
                        : themeTokens.border,
                      boxShadow: isFlashing
                        ? `0 0 0 3px ${themeTokens.evidence.border}`
                        : isActiveEvidence
                          ? `0 0 0 1px ${themeTokens.evidence.border}`
                          : undefined,
                    }}
                    className="space-y-3.5 rounded-2xl border p-4 motion-safe:transition-all sm:p-5"
                  >
                    {/* Card Header */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          style={{
                            backgroundColor: isActiveEvidence
                              ? themeTokens.evidence.activeBadgeBg
                              : themeTokens.accent,
                            color: themeTokens.accentInk,
                          }}
                          className="inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold tabular-nums"
                        >
                          Câu {q.questionNumber}
                        </span>

                        {isMultiPassage ? (
                          <span
                            style={{
                              backgroundColor: themeTokens.mutedBg,
                              borderColor: themeTokens.border,
                              color: themeTokens.inkMuted,
                            }}
                            className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                          >
                            P{q.passageNumber}
                          </span>
                        ) : null}

                        <span
                          style={{
                            backgroundColor: themeTokens.mutedBg,
                            borderColor: themeTokens.border,
                            color: themeTokens.inkMuted,
                          }}
                          className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                        >
                          {typeMeta.shortLabel}
                        </span>

                        {q.isFlagged ? (
                          <span
                            data-testid={`review-flag-badge-${q.questionNumber}`}
                            style={{
                              backgroundColor: themeTokens.flagBg,
                              borderColor: themeTokens.flagBorder,
                              color: themeTokens.flagInk,
                            }}
                            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                          >
                            <Flag className="h-3 w-3" aria-hidden="true" />
                            <span>Gắn cờ</span>
                          </span>
                        ) : null}
                      </div>

                      <span
                        data-testid={`review-status-badge-${q.questionNumber}`}
                        style={{
                          backgroundColor: statusTone.bg,
                          borderColor: statusTone.border,
                          color: statusTone.ink,
                        }}
                        className="inline-flex items-center gap-1 rounded-md border px-2.5 py-0.5 text-xs font-semibold"
                      >
                        {q.status === "CORRECT" ? (
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        ) : q.status === "INCORRECT" ? (
                          <XCircle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <HelpCircle
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        )}
                        <span>{statusTone.label}</span>
                      </span>
                    </div>

                    {/* Question Prompt */}
                    <p className="text-sm font-semibold leading-relaxed [overflow-wrap:anywhere]">
                      {q.prompt}
                    </p>

                    {/* Answers Comparison */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div
                        style={{
                          backgroundColor: themeTokens.surfaceBg,
                          borderColor: themeTokens.border,
                        }}
                        className="min-w-0 space-y-1 rounded-xl border p-3"
                      >
                        <p
                          style={{ color: themeTokens.inkMuted }}
                          className="text-[11px] font-semibold uppercase tracking-wide"
                        >
                          Đáp án của bạn
                        </p>
                        <p
                          data-testid={`review-user-answer-${q.questionNumber}`}
                          style={{
                            color: q.isUnanswered
                              ? themeTokens.inkMuted
                              : statusTone.ink,
                          }}
                          className="min-w-0 text-sm font-semibold [overflow-wrap:anywhere]"
                        >
                          {userDisplay ? userDisplay.formatted : "— (Bỏ trống)"}
                        </p>
                        {q.exceededWordLimit && q.wordLimit !== null ? (
                          <span
                            style={{
                              backgroundColor: themeTokens.warningBg,
                              borderColor: themeTokens.warningBorder,
                              color: themeTokens.warningInk,
                            }}
                            className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                          >
                            <AlertTriangle
                              className="h-3 w-3 shrink-0"
                              aria-hidden="true"
                            />
                            <span>
                              Vượt giới hạn từ ({q.wordCount}/{q.wordLimit} từ)
                            </span>
                          </span>
                        ) : null}
                      </div>

                      <div
                        style={{
                          backgroundColor: themeTokens.accentSoftBg,
                          borderColor: themeTokens.accentSoftBorder,
                        }}
                        className="min-w-0 space-y-1 rounded-xl border p-3"
                      >
                        <p
                          style={{
                            color:
                              themeTokens.id === "dark"
                                ? "#7ADFD6"
                                : themeTokens.accent,
                          }}
                          className="text-[11px] font-semibold uppercase tracking-wide"
                        >
                          Đáp án đúng chuẩn IELTS
                        </p>

                        <div
                          data-testid={`review-accepted-answers-${q.questionNumber}`}
                          className="min-w-0 space-y-1 text-sm [overflow-wrap:anywhere]"
                        >
                          {primaryAcceptedList.map((item, optIdx) => (
                            <p
                              key={`${q.questionNumber}-acc-${optIdx}`}
                              style={{ color: themeTokens.ink }}
                              className="font-semibold"
                            >
                              {item.formatted}
                            </p>
                          ))}

                          {q.groupAcceptedAnswers !== null ? (
                            <p
                              style={{ color: themeTokens.inkMuted }}
                              className="text-[11px]"
                            >
                              Nhóm chọn nhiều đáp án (chấm độc lập không phụ
                              thuộc thứ tự)
                            </p>
                          ) : null}

                          {extraVariants.length > 0 ? (
                            <p
                              style={{ color: themeTokens.inkMuted }}
                              className="text-xs"
                            >
                              Biến thể chấp nhận:{" "}
                              <span
                                style={{ color: themeTokens.ink }}
                                className="font-medium"
                              >
                                {extraVariants.join(" · ")}
                              </span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {/* Detailed Vietnamese Explanation */}
                    <div
                      data-testid={`review-explanation-${q.questionNumber}`}
                      style={{
                        backgroundColor: themeTokens.surfaceBg,
                        borderColor: themeTokens.border,
                      }}
                      className="space-y-2 rounded-xl border p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          style={{ color: themeTokens.ink }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold"
                        >
                          <BookOpenText
                            className="h-3.5 w-3.5 shrink-0"
                            style={{
                              color:
                                themeTokens.id === "dark"
                                  ? "#7ADFD6"
                                  : themeTokens.accent,
                            }}
                            aria-hidden="true"
                          />
                          <span>Giải thích chi tiết</span>
                        </span>

                        {paragraphLabelDisplay ? (
                          <span
                            style={{
                              backgroundColor: themeTokens.evidence.bg,
                              borderColor: themeTokens.evidence.border,
                              color: themeTokens.evidence.ink,
                            }}
                            className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
                          >
                            Đoạn {paragraphLabelDisplay}
                          </span>
                        ) : null}
                      </div>

                      <p
                        style={{ color: themeTokens.ink }}
                        className="text-xs leading-relaxed sm:text-sm [overflow-wrap:anywhere]"
                      >
                        {q.explanation}
                      </p>

                      {loc && !loc.found ? (
                        <p
                          data-testid={`review-evidence-fallback-${q.questionNumber}`}
                          style={{
                            backgroundColor: themeTokens.warningBg,
                            borderColor: themeTokens.warningBorder,
                            color: themeTokens.warningInk,
                          }}
                          className="flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                        >
                          <Info
                            className="mt-0.5 h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            Không khớp nguyên văn trích dẫn dẫn chứng trong văn
                            bản; vui lòng đối chiếu trực tiếp tại Passage{" "}
                            {q.passageNumber}
                            {paragraphLabelDisplay
                              ? ` (Đoạn ${paragraphLabelDisplay})`
                              : ""}
                            .
                          </span>
                        </p>
                      ) : null}
                    </div>

                    {/* Footer Action: Locate Evidence */}
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        data-testid={`review-view-evidence-${q.questionNumber}`}
                        onClick={() => onLocateEvidence(q.questionNumber)}
                        style={
                          isActiveEvidence
                            ? {
                                backgroundColor:
                                  themeTokens.evidence.activeBadgeBg,
                                borderColor: themeTokens.evidence.activeBadgeBg,
                                color: themeTokens.evidence.activeBadgeInk,
                              }
                            : {
                                backgroundColor: themeTokens.evidence.bg,
                                borderColor: themeTokens.evidence.border,
                                color: themeTokens.evidence.ink,
                              }
                        }
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3.5 text-xs font-bold cursor-pointer motion-safe:transition-opacity hover:opacity-90"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {isActiveEvidence
                            ? "Đang xem dẫn chứng"
                            : "Xem dẫn chứng"}
                        </span>
                      </button>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
