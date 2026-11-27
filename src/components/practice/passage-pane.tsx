"use client";

import { Eraser, Highlighter, Trash2, X } from "lucide-react";
import {
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  computeClampedPopoverPosition,
  extractPassageSelection,
  type ParagraphSelectionSlice,
  type PopoverCoordinates,
} from "@/lib/dom-selection";
import {
  buildHighlightedSegments,
  FONT_SIZE_CONFIG,
  getPassageQuestionRange,
  HIGHLIGHT_COLORS,
  HIGHLIGHT_COLOR_LABELS,
  type ExamFontSize,
  type ExamThemeTokens,
  type HighlightColor,
  type TextHighlight,
} from "@/lib/exam-workspace";
import type { SafePassageDTO } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

type HighlightPopoverState =
  | {
      mode: "create";
      slices: ParagraphSelectionSlice[];
      coords: PopoverCoordinates;
    }
  | {
      mode: "edit";
      highlightId: string;
      currentColor: HighlightColor;
      coords: PopoverCoordinates;
    };

interface PassagePaneProps {
  passages: SafePassageDTO[];
  activePassage: SafePassageDTO;
  isFullTestMultiPassage: boolean;
  onSelectPassage: (passageNumber: number) => void;
  highlights: TextHighlight[];
  onAddHighlights: (
    slices: ParagraphSelectionSlice[],
    color: HighlightColor,
  ) => void;
  onChangeHighlightColor: (id: string, color: HighlightColor) => void;
  onRemoveHighlight: (id: string) => void;
  onClearPassageHighlights: () => void;
  fontSize: ExamFontSize;
  themeTokens: ExamThemeTokens;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onScrollPositionChange: (passageNumber: number, scrollTop: number) => void;
  popoverDismissKey: string;
}

export function PassagePane({
  passages,
  activePassage,
  isFullTestMultiPassage,
  onSelectPassage,
  highlights,
  onAddHighlights,
  onChangeHighlightColor,
  onRemoveHighlight,
  onClearPassageHighlights,
  fontSize,
  themeTokens,
  scrollContainerRef,
  onScrollPositionChange,
  popoverDismissKey,
}: PassagePaneProps) {
  const passageBodyRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popover, setPopover] = useState<HighlightPopoverState | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  const fontConfig = FONT_SIZE_CONFIG[fontSize];
  const passageHighlights = highlights.filter(
    (h) => h.passageNumber === activePassage.passageNumber,
  );

  useEffect(() => {
    setPopover(null);
    setConfirmClearOpen(false);
  }, [popoverDismissKey]);

  useEffect(() => {
    if (passageHighlights.length === 0) {
      setConfirmClearOpen(false);
    }
  }, [passageHighlights.length]);

  useEffect(() => {
    if (!popover) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPopover(null);
      }
    };

    const handleResize = () => {
      setPopover(null);
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) {
        return;
      }
      if (
        target instanceof Element &&
        target.closest("[data-highlight-id]") &&
        popover.mode === "edit"
      ) {
        return;
      }
      setPopover(null);
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    document.addEventListener("pointerdown", handlePointerDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [popover]);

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

  return (
    <section
      aria-label={`Bài đọc Passage ${activePassage.passageNumber}`}
      style={{
        backgroundColor: themeTokens.surfaceBg,
        color: themeTokens.ink,
      }}
      className="flex h-full min-h-0 flex-col"
    >
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="shrink-0 border-b px-3 py-2 sm:px-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isFullTestMultiPassage ? (
            <div
              role="group"
              aria-label="Chọn Passage"
              className="flex flex-wrap items-center gap-1.5"
            >
              {passages.map((p) => {
                const isCurrent = p.passageNumber === activePassage.passageNumber;
                const range = getPassageQuestionRange(p);
                return (
                  <button
                    key={p.passageNumber}
                    type="button"
                    data-testid={`passage-tab-${p.passageNumber}`}
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => onSelectPassage(p.passageNumber)}
                    style={
                      isCurrent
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
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer tabular-nums"
                  >
                    <span>Passage {p.passageNumber}</span>
                    <span className="opacity-80">
                      ({range.startQuestion}–{range.endQuestion})
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span
                style={{
                  color:
                    themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
                }}
              >
                Reading Passage {activePassage.passageNumber}
              </span>
              <span style={{ color: themeTokens.inkMuted }} className="tabular-nums">
                · {activePassage.paragraphs.length} đoạn văn
              </span>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span
              style={{ color: themeTokens.inkMuted }}
              className="hidden items-center gap-1 text-[11px] sm:inline-flex tabular-nums"
            >
              <Highlighter className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{passageHighlights.length} tô sáng</span>
            </span>

            <button
              type="button"
              data-testid="clear-all-highlights-btn"
              disabled={passageHighlights.length === 0}
              onClick={() => setConfirmClearOpen((prev) => !prev)}
              style={{
                borderColor: themeTokens.border,
                backgroundColor: themeTokens.surfaceBg,
                color: themeTokens.ink,
              }}
              className={cn(
                "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-opacity cursor-pointer",
                passageHighlights.length === 0
                  ? "cursor-not-allowed opacity-45"
                  : "hover:opacity-85",
              )}
            >
              <Eraser className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa tất cả highlight</span>
            </button>
          </div>
        </div>

        {confirmClearOpen && passageHighlights.length > 0 ? (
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
              Xóa toàn bộ {passageHighlights.length} vùng tô sáng ở Passage{" "}
              {activePassage.passageNumber}?
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="confirm-clear-highlights-btn"
                onClick={() => {
                  onClearPassageHighlights();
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

      <div
        ref={scrollContainerRef}
        data-testid="passage-scroll-container"
        onScroll={(e) => {
          setPopover(null);
          onScrollPositionChange(
            activePassage.passageNumber,
            e.currentTarget.scrollTop,
          );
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
              Reading Passage {activePassage.passageNumber}
            </p>
            <h2 className="font-serif text-xl font-semibold leading-snug sm:text-2xl">
              {activePassage.title}
            </h2>
            {activePassage.subtitle ? (
              <p
                style={{ color: themeTokens.inkMuted }}
                className="text-sm italic leading-relaxed"
              >
                {activePassage.subtitle}
              </p>
            ) : null}
          </div>

          <div className="space-y-4">
            {activePassage.paragraphs.map((paragraph, idx) => {
              const paraHighlights = passageHighlights.filter(
                (h) => h.paragraphIndex === idx,
              );
              const segments = buildHighlightedSegments(
                paragraph.content,
                paraHighlights,
              );

              return (
                <div
                  key={`${activePassage.passageNumber}-p-${idx}`}
                  className="flex items-start gap-3"
                >
                  {paragraph.label ? (
                    <span
                      style={{
                        backgroundColor: themeTokens.mutedBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.ink,
                      }}
                      className="select-none mt-1 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-bold tabular-nums"
                    >
                      {paragraph.label}
                    </span>
                  ) : null}

                  <p
                    data-paragraph-text="true"
                    data-paragraph-index={idx}
                    style={{
                      fontSize: `${fontConfig.px}px`,
                      lineHeight: fontConfig.lineHeight,
                    }}
                    className="min-w-0 flex-1 font-serif"
                  >
                    {segments.map((seg, segIdx) => {
                      if (!seg.highlight) {
                        return <span key={segIdx}>{seg.text}</span>;
                      }
                      const hl = seg.highlight;
                      const hlPalette = themeTokens.highlights[hl.color];
                      return (
                        <mark
                          key={hl.id}
                          data-highlight-id={hl.id}
                          data-highlight-color={hl.color}
                          style={{
                            backgroundColor: hlPalette.bg,
                            color: hlPalette.ink,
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
                    })}
                  </p>
                </div>
              );
            })}
          </div>
        </article>
      </div>

      {popover ? (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Công cụ tô sáng văn bản"
          data-testid="highlight-popover"
          data-popover-mode={popover.mode}
          data-popover-placement={popover.coords.placement}
          style={{
            left: `${popover.coords.left}px`,
            top: `${popover.coords.top}px`,
            backgroundColor: themeTokens.popoverBg,
            borderColor: themeTokens.popoverBorder,
            color: themeTokens.ink,
          }}
          className="fixed z-40 flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 shadow-lg"
        >
          {popover.mode === "create" ? (
            <>
              <button
                type="button"
                data-testid="highlight-apply-yellow"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => handleApplyNewHighlight("yellow")}
                style={{
                  backgroundColor: themeTokens.highlights.yellow.bg,
                  color: themeTokens.highlights.yellow.ink,
                  borderColor: themeTokens.highlights.yellow.swatch,
                }}
                className="inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold cursor-pointer"
              >
                <Highlighter className="h-3 w-3" aria-hidden="true" />
                <span>Tô vàng</span>
              </button>
              {(["mint", "rose"] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  data-testid={`highlight-apply-${color}`}
                  aria-label={`Tô màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
                  title={`Tô màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleApplyNewHighlight(color)}
                  style={{
                    backgroundColor: themeTokens.highlights[color].swatch,
                  }}
                  className="h-6 w-6 rounded-full border border-black/15 transition-transform hover:scale-110 cursor-pointer"
                />
              ))}
            </>
          ) : (
            <>
              {HIGHLIGHT_COLORS.map((color) => {
                const isSelected = popover.currentColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    data-testid={`highlight-edit-${color}`}
                    aria-label={`Đổi sang màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
                    title={`Đổi sang màu ${HIGHLIGHT_COLOR_LABELS[color]}`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleEditHighlightColor(color)}
                    style={{
                      backgroundColor: themeTokens.highlights[color].swatch,
                    }}
                    className={cn(
                      "h-6 w-6 rounded-full border border-black/20 transition-transform hover:scale-110 cursor-pointer",
                      isSelected && "ring-2 ring-offset-1 ring-current",
                    )}
                  />
                );
              })}

              <span
                style={{ backgroundColor: themeTokens.border }}
                className="mx-0.5 h-5 w-px"
                aria-hidden="true"
              />

              <button
                type="button"
                data-testid="highlight-delete-single"
                onMouseDown={(e) => e.preventDefault()}
                onClick={handleDeleteSingleHighlight}
                style={{
                  color: themeTokens.id === "dark" ? "#FDA4AF" : "#991B1B",
                }}
                className={cn(
                  "inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-semibold cursor-pointer",
                  themeTokens.id === "dark"
                    ? "hover:bg-[#3D1820]"
                    : "hover:bg-[#FDECEC]",
                )}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa</span>
              </button>
            </>
          )}

          <button
            type="button"
            aria-label="Đóng công cụ tô sáng"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setPopover(null)}
            style={{ color: themeTokens.inkMuted }}
            className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-md hover:opacity-75 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </section>
  );
}