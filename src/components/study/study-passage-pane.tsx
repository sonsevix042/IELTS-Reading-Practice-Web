"use client";

import { BookOpen, Eraser, Highlighter, Scissors, Sparkles } from "lucide-react";
import {
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  computeClampedPopoverPosition,
  extractPassageSelection,
  type ParagraphSelectionSlice,
} from "@/lib/dom-selection";
import {
  buildEvidenceOverlaySegments,
  type ParagraphEvidenceSpan,
} from "@/lib/evidence-locator";
import {
  FONT_SIZE_CONFIG,
  type ExamFontSize,
  type ExamThemeTokens,
  type HighlightColor,
} from "@/lib/exam-workspace";
import type {
  AttemptHighlightItem,
  StudyHighlightItem,
  StudyUnitDTO,
  StudyUnitGradeDTO,
} from "@/lib/ielts-types";
import { getTrailingOmittedParagraphCount } from "@/lib/study-extractor";
import { cn } from "@/lib/utils";
import {
  HighlightPopover,
  type HighlightPopoverState,
} from "../practice/highlight-popover";

interface StudyPassagePaneProps {
  unit: StudyUnitDTO;
  unitIndex: number;
  highlights: StudyHighlightItem[];
  unitGrade: StudyUnitGradeDTO | null;
  activeEvidenceQuestionNumber: number | null;
  flashEvidenceQuestionNumber: number | null;
  onAddHighlights: (
    slices: ParagraphSelectionSlice[],
    color: HighlightColor,
  ) => void;
  onChangeHighlightColor: (id: string, color: HighlightColor) => void;
  onRemoveHighlight: (id: string) => void;
  onClearUnitHighlights: () => void;
  onClickEvidenceBadge: (questionNumber: number) => void;
  onClickEvidenceSegment: (questionNumbers: number[]) => void;
  fontSize: ExamFontSize;
  themeTokens: ExamThemeTokens;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onScrollPositionChange: (unitId: string, scrollTop: number) => void;
  popoverDismissKey: string;
}

export function StudyPassagePane({
  unit,
  unitIndex,
  highlights,
  unitGrade,
  activeEvidenceQuestionNumber,
  flashEvidenceQuestionNumber,
  onAddHighlights,
  onChangeHighlightColor,
  onRemoveHighlight,
  onClearUnitHighlights,
  onClickEvidenceBadge,
  onClickEvidenceSegment,
  fontSize,
  themeTokens,
  scrollContainerRef,
  onScrollPositionChange,
  popoverDismissKey,
}: StudyPassagePaneProps) {
  const passageBodyRef = useRef<HTMLDivElement>(null);
  const popoverAnchorScrollTopRef = useRef<number>(0);
  const [popover, setPopover] = useState<HighlightPopoverState | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const fontConfig = FONT_SIZE_CONFIG[fontSize];
  const trailingOmittedCount = unit.isExcerpt
    ? getTrailingOmittedParagraphCount(unit.paragraphs, unit.totalParagraphCount)
    : 0;

  useEffect(() => {
    setPopover(null);
    setConfirmClearOpen(false);
  }, [popoverDismissKey]);

  useEffect(() => {
    if (highlights.length === 0) {
      setConfirmClearOpen(false);
    }
  }, [highlights.length]);

  const handleClosePopover = useCallback(() => setPopover(null), []);

  // Tầng 4 Adapter: gắn passageNumber cục bộ = 1 để cô lập hoàn toàn theo unitId
  const adaptedHighlights = useMemo<AttemptHighlightItem[]>(
    () =>
      highlights.map((h) => ({
        ...h,
        passageNumber: 1,
      })),
    [highlights],
  );

  // Tầng 3: locatedEvidence.paragraphIndex đã khớp 1-1 với chỉ số hiển thị unit.paragraphs
  const evidencesByParagraph = useMemo(() => {
    const map = new Map<number, ParagraphEvidenceSpan[]>();
    if (!unitGrade) return map;
    for (const q of unitGrade.questions) {
      const loc = q.locatedEvidence;
      if (
        loc.found &&
        loc.paragraphIndex !== null &&
        loc.startOffset !== null &&
        loc.endOffset !== null
      ) {
        const list = map.get(loc.paragraphIndex) ?? [];
        list.push({
          questionNumber: q.questionNumber,
          startOffset: loc.startOffset,
          endOffset: loc.endOffset,
        });
        map.set(loc.paragraphIndex, list);
      }
    }
    return map;
  }, [unitGrade]);

  const handlePassageSelectionTrigger = () => {
    const bodyEl = passageBodyRef.current;
    if (!bodyEl) return;

    const extracted = extractPassageSelection(bodyEl, window.getSelection());
    if (!extracted) {
      return;
    }

    const coords = computeClampedPopoverPosition(extracted.rect, {
      width: window.innerWidth,
      height: window.innerHeight,
    });
    popoverAnchorScrollTopRef.current = scrollContainerRef.current?.scrollTop ?? 0;
    setPopover({
      mode: "create",
      slices: extracted.slices,
      coords,
    });
  };

  const handleApplyNewHighlight = (color: HighlightColor) => {
    if (popover?.mode !== "create") return;
    onAddHighlights(popover.slices, color);
    window.getSelection()?.removeAllRanges();
    setPopover(null);
  };

  const handleEditHighlightColor = (color: HighlightColor) => {
    if (popover?.mode !== "edit") return;
    onChangeHighlightColor(popover.highlightId, color);
    window.getSelection()?.removeAllRanges();
    setPopover(null);
  };

  const handleDeleteSingleHighlight = () => {
    if (popover?.mode !== "edit") return;
    onRemoveHighlight(popover.highlightId);
    window.getSelection()?.removeAllRanges();
    setPopover(null);
  };

  const isReducedExcerpt =
    unit.isExcerpt && unit.relevantParagraphCount < unit.totalParagraphCount;

  return (
    <section
      aria-label={`Bài đọc Phần ${unitIndex + 1}: ${unit.passageTitle}`}
      style={{
        backgroundColor: themeTokens.surfaceBg,
        color: themeTokens.ink,
      }}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Passage Sub-header */}
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="shrink-0 border-b px-3 py-2 sm:px-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <span
              data-testid="study-excerpt-badge"
              style={
                isReducedExcerpt
                  ? {
                      backgroundColor: themeTokens.answeredBg,
                      borderColor: themeTokens.answeredBorder,
                      color: themeTokens.answeredInk,
                    }
                  : {
                      backgroundColor: themeTokens.accentSoftBg,
                      borderColor: themeTokens.accentSoftBorder,
                      color:
                        themeTokens.id === "dark"
                          ? "#7ADFD6"
                          : themeTokens.accent,
                    }
              }
              className="inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums"
            >
              {unit.isExcerpt ? (
                <Scissors className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <BookOpen className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span>
                {unit.isExcerpt
                  ? isReducedExcerpt
                    ? `Chỉ đọc ${unit.relevantParagraphCount}/${unit.totalParagraphCount} đoạn liên quan`
                    : `Đủ ${unit.totalParagraphCount}/${unit.totalParagraphCount} đoạn liên quan`
                  : `Toàn văn ${unit.totalParagraphCount} đoạn`}
              </span>
            </span>

            {unitGrade ? (
              <span
                style={{ color: themeTokens.inkMuted }}
                className="hidden items-center gap-1 text-[11px] font-medium xl:inline-flex"
              >
                <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Bấm [Câu N] để nhảy về giải thích</span>
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <span
              style={{ color: themeTokens.inkMuted }}
              className="hidden items-center gap-1 text-[11px] sm:inline-flex tabular-nums"
            >
              <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{highlights.length} tô sáng</span>
            </span>

            <button
              type="button"
              data-testid="clear-all-highlights-btn"
              disabled={highlights.length === 0}
              onClick={() => setConfirmClearOpen((prev) => !prev)}
              style={{
                borderColor: themeTokens.border,
                backgroundColor: themeTokens.surfaceBg,
                color: themeTokens.ink,
              }}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-opacity cursor-pointer",
                highlights.length === 0
                  ? "cursor-not-allowed opacity-45"
                  : "hover:opacity-85",
              )}
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa tất cả highlight</span>
            </button>
          </div>
        </div>

        {confirmClearOpen && highlights.length > 0 ? (
          <div
            data-testid="clear-highlights-confirm"
            role="alertdialog"
            aria-label="Xác nhận xóa toàn bộ highlight"
            style={{
              backgroundColor: themeTokens.flagBg,
              borderColor: themeTokens.flagBorder,
              color: themeTokens.ink,
            }}
            className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs"
          >
            <span className="font-medium tabular-nums">
              Xóa toàn bộ {highlights.length} vùng tô sáng ở Phần{" "}
              {unitIndex + 1}?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="confirm-clear-highlights-btn"
                onClick={() => {
                  onClearUnitHighlights();
                  setConfirmClearOpen(false);
                  setPopover(null);
                }}
                className="rounded-md bg-[#8C2D38] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#73232D] cursor-pointer"
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                style={{
                  borderColor: themeTokens.border,
                  backgroundColor: themeTokens.cardBg,
                  color: themeTokens.ink,
                }}
                className="rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
              >
                Hủy
              </button>
            </div>
          </div>
        ) : null}
      </div>

      {/* Scrollable Passage Content */}
      <div
        ref={scrollContainerRef}
        data-testid="study-passage-scroll-container"
        onScroll={(e) => {
          const nextTop = e.currentTarget.scrollTop;
          if (Math.abs(nextTop - popoverAnchorScrollTopRef.current) > 4) {
            setPopover(null);
          }
          onScrollPositionChange(unit.unitId, nextTop);
        }}
        onMouseUp={handlePassageSelectionTrigger}
        onKeyUp={(e) => {
          if (e.shiftKey) {
            handlePassageSelectionTrigger();
          }
        }}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6"
      >
        <article
          ref={passageBodyRef}
          data-passage-body="true"
          className="mx-auto max-w-3xl space-y-5 pb-10"
        >
          <div
            style={{ borderColor: themeTokens.border }}
            className="space-y-1.5 border-b pb-4"
          >
            <p
              style={{
                color:
                  themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
              }}
              className="text-xs font-bold uppercase tracking-wider"
            >
              {unit.testTitle} · Reading Passage {unit.passageNumber}
            </p>
            <h2 className="font-serif text-xl font-semibold leading-snug sm:text-2xl">
              {unit.passageTitle}
            </h2>
            {unit.passageSubtitle ? (
              <p
                style={{ color: themeTokens.inkMuted }}
                className="text-sm italic leading-relaxed"
              >
                {unit.passageSubtitle}
              </p>
            ) : null}
          </div>

          <div className="space-y-4">
            {unit.paragraphs.map((paragraph, idx) => {
              const paraHighlights = adaptedHighlights.filter(
                (h) => h.paragraphIndex === idx,
              );
              const paraEvidences = evidencesByParagraph.get(idx) ?? [];
              const segments = buildEvidenceOverlaySegments(
                paragraph.content,
                paraHighlights,
                paraEvidences,
                activeEvidenceQuestionNumber,
              );

              return (
                <div
                  key={`${unit.unitId}-p-${idx}`}
                  className="space-y-3"
                >
                  {unit.isExcerpt && paragraph.omittedBeforeCount > 0 ? (
                    <div
                      data-testid={`excerpt-omitted-before-${paragraph.originalIndex}`}
                      data-excerpt-omitted="true"
                      role="note"
                      style={{
                        backgroundColor: themeTokens.mutedBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.inkMuted,
                      }}
                      className="select-none rounded-lg border border-dashed px-3 py-1.5 text-center text-xs font-semibold tracking-wide tabular-nums"
                    >
                      ••• Đã lược bỏ {paragraph.omittedBeforeCount} đoạn không
                      liên quan •••
                    </div>
                  ) : null}

                  <div
                    data-display-paragraph-index={idx}
                    data-original-paragraph-index={paragraph.originalIndex}
                    data-paragraph-label={paragraph.label}
                    className="flex items-start gap-3"
                  >
                    <span
                      style={{
                        backgroundColor: themeTokens.mutedBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.ink,
                      }}
                      className="select-none mt-1 inline-flex min-h-7 min-w-7 shrink-0 items-center justify-center rounded-md border px-1.5 text-xs font-bold tabular-nums"
                    >
                      {paragraph.label}
                    </span>

                    <p
                      data-paragraph-text="true"
                      data-paragraph-index={idx}
                      style={{
                        fontSize: `${fontConfig.px}px`,
                        lineHeight: fontConfig.lineHeight,
                      }}
                      className="min-w-0 flex-1 font-serif [overflow-wrap:anywhere]"
                    >
                      {segments.map((seg) => {
                        const hasEvidence =
                          seg.evidenceQuestionNumbers.length > 0;
                        const isFlashing =
                          flashEvidenceQuestionNumber !== null &&
                          seg.evidenceQuestionNumbers.includes(
                            flashEvidenceQuestionNumber,
                          );
                        const hl = seg.highlight;
                        const hlPalette = hl
                          ? themeTokens.highlights[hl.color]
                          : null;

                        let segmentNode;
                        if (!hlPalette && !hasEvidence) {
                          segmentNode = (
                            <span data-passage-segment="true">{seg.text}</span>
                          );
                        } else if (hlPalette && hl) {
                          // Luôn mở HighlightPopover mode="edit" khi click vào <mark> có highlight cá nhân
                          const underlineWidth = seg.isActiveEvidence ? 3 : 2;
                          segmentNode = (
                            <mark
                              data-passage-segment="true"
                              data-highlight-id={hl.id}
                              data-highlight-color={hl.color}
                              data-evidence-questions={
                                hasEvidence
                                  ? seg.evidenceQuestionNumbers.join(" ")
                                  : undefined
                              }
                              data-evidence-active={
                                hasEvidence
                                  ? seg.isActiveEvidence
                                    ? "true"
                                    : "false"
                                  : undefined
                              }
                              data-evidence-flash={
                                hasEvidence
                                  ? isFlashing
                                    ? "true"
                                    : "false"
                                  : undefined
                              }
                              style={{
                                backgroundColor: hlPalette.bg,
                                color: hlPalette.ink,
                                ...(hasEvidence
                                  ? {
                                      borderBottom: `${underlineWidth}px solid ${themeTokens.evidence.underline}`,
                                      boxShadow: isFlashing
                                        ? `0 0 0 2px ${themeTokens.evidence.border}`
                                        : undefined,
                                    }
                                  : {}),
                              }}
                              onClick={(e) => {
                                const sel = window.getSelection();
                                if (sel && !sel.isCollapsed) {
                                  return;
                                }
                                e.stopPropagation();
                                const coords = computeClampedPopoverPosition(
                                  e.currentTarget.getBoundingClientRect(),
                                  {
                                    width: window.innerWidth,
                                    height: window.innerHeight,
                                  },
                                );
                                popoverAnchorScrollTopRef.current =
                                  scrollContainerRef.current?.scrollTop ?? 0;
                                setPopover({
                                  mode: "edit",
                                  highlightId: hl.id,
                                  currentColor: hl.color,
                                  coords,
                                });
                              }}
                              className="cursor-pointer rounded-[3px] px-0.5 transition-opacity hover:opacity-90"
                            >
                              {seg.text}
                            </mark>
                          );
                        } else {
                          const underlineWidth = seg.isActiveEvidence ? 3 : 2;
                          segmentNode = (
                            <mark
                              data-passage-segment="true"
                              data-evidence-questions={seg.evidenceQuestionNumbers.join(
                                " ",
                              )}
                              data-evidence-active={
                                seg.isActiveEvidence ? "true" : "false"
                              }
                              data-evidence-flash={
                                isFlashing ? "true" : "false"
                              }
                              style={{
                                backgroundColor: seg.isActiveEvidence
                                  ? themeTokens.evidence.activeBg
                                  : themeTokens.evidence.bg,
                                color: seg.isActiveEvidence
                                  ? themeTokens.evidence.activeInk
                                  : themeTokens.evidence.ink,
                                borderBottom: `${underlineWidth}px solid ${themeTokens.evidence.underline}`,
                                boxShadow: isFlashing
                                  ? `0 0 0 2px ${themeTokens.evidence.border}`
                                  : undefined,
                              }}
                              onClick={() => {
                                const sel = window.getSelection();
                                if (sel && !sel.isCollapsed) {
                                  return;
                                }
                                onClickEvidenceSegment(
                                  seg.evidenceQuestionNumbers,
                                );
                              }}
                              className="cursor-pointer rounded-[3px] px-0.5 motion-safe:transition-colors"
                            >
                              {seg.text}
                            </mark>
                          );
                        }

                        return (
                          <span
                            key={`${seg.startOffset}-${seg.endOffset}`}
                            className="inline"
                          >
                            {seg.startingEvidenceQuestionNumbers.map((qNum) => {
                              const isBadgeActive =
                                qNum === activeEvidenceQuestionNumber;
                              const isBadgeFlash =
                                qNum === flashEvidenceQuestionNumber;
                              return (
                                <button
                                  key={`badge-${qNum}`}
                                  type="button"
                                  data-testid={`study-evidence-badge-${qNum}`}
                                  data-evidence-badge={qNum}
                                  data-skip-selection-offset="true"
                                  data-evidence-active={
                                    isBadgeActive ? "true" : "false"
                                  }
                                  data-evidence-flash={
                                    isBadgeFlash ? "true" : "false"
                                  }
                                  aria-label={`Xem giải thích Câu ${qNum}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onClickEvidenceBadge(qNum);
                                  }}
                                  style={{
                                    backgroundColor: isBadgeActive
                                      ? themeTokens.evidence.activeBadgeBg
                                      : themeTokens.evidence.badgeBg,
                                    color: isBadgeActive
                                      ? themeTokens.evidence.activeBadgeInk
                                      : themeTokens.evidence.badgeInk,
                                    boxShadow: isBadgeFlash
                                      ? `0 0 0 3px ${themeTokens.evidence.border}`
                                      : undefined,
                                  }}
                                  className="mr-1 inline-flex items-center rounded px-1.5 py-0.5 align-baseline font-sans text-[11px] font-bold leading-none tracking-tight cursor-pointer select-none tabular-nums motion-safe:transition-all hover:opacity-90"
                                >
                                  [Câu {qNum}]
                                </button>
                              );
                            })}
                            {segmentNode}
                          </span>
                        );
                      })}
                    </p>
                  </div>
                </div>
              );
            })}

            {unit.isExcerpt && trailingOmittedCount > 0 ? (
              <div
                data-testid="excerpt-omitted-after"
                data-excerpt-omitted="true"
                role="note"
                style={{
                  backgroundColor: themeTokens.mutedBg,
                  borderColor: themeTokens.border,
                  color: themeTokens.inkMuted,
                }}
                className="select-none rounded-lg border border-dashed px-3 py-1.5 text-center text-xs font-semibold tracking-wide tabular-nums"
              >
                ••• Đã lược bỏ {trailingOmittedCount} đoạn không liên quan •••
              </div>
            ) : null}
          </div>
        </article>
      </div>

      <HighlightPopover
        popover={popover}
        themeTokens={themeTokens}
        onApplyNewHighlight={handleApplyNewHighlight}
        onEditHighlightColor={handleEditHighlightColor}
        onDeleteSingleHighlight={handleDeleteSingleHighlight}
        onClose={handleClosePopover}
      />
    </section>
  );
}
