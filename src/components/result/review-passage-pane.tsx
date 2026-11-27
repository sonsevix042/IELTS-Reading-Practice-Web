"use client";

import { BookOpen, Highlighter, Sparkles } from "lucide-react";
import { type RefObject, useMemo } from "react";
import {
  buildEvidenceOverlaySegments,
  type LocatedQuestionEvidence,
  type ParagraphEvidenceSpan,
} from "@/lib/evidence-locator";
import {
  FONT_SIZE_CONFIG,
  type ExamFontSize,
  type ExamThemeTokens,
} from "@/lib/exam-theme";
import type {
  AttemptHighlightItem,
  ReviewPassageDTO,
} from "@/lib/ielts-types";

interface ReviewPassagePaneProps {
  passages: ReviewPassageDTO[];
  activePassage: ReviewPassageDTO;
  highlights: AttemptHighlightItem[];
  locatedEvidenceByQuestion: ReadonlyMap<number, LocatedQuestionEvidence>;
  activeEvidenceQuestionNumber: number | null;
  flashEvidenceQuestionNumber: number | null;
  fontSize: ExamFontSize;
  themeTokens: ExamThemeTokens;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onSelectPassage: (passageNumber: number) => void;
  onScrollPositionChange: (passageNumber: number, scrollTop: number) => void;
  onClickEvidenceBadge: (questionNumber: number) => void;
  onClickEvidenceSegment: (questionNumbers: number[]) => void;
}

function getReviewPassageRange(passage: ReviewPassageDTO): {
  startQuestion: number;
  endQuestion: number;
} {
  const nums: number[] = [];
  for (const g of passage.questionGroups) {
    for (const q of g.questions) {
      nums.push(q.questionNumber);
    }
  }
  nums.sort((a, b) => a - b);
  return {
    startQuestion: nums[0] ?? 0,
    endQuestion: nums[nums.length - 1] ?? 0,
  };
}

export function ReviewPassagePane({
  passages,
  activePassage,
  highlights,
  locatedEvidenceByQuestion,
  activeEvidenceQuestionNumber,
  flashEvidenceQuestionNumber,
  fontSize,
  themeTokens,
  scrollContainerRef,
  onSelectPassage,
  onScrollPositionChange,
  onClickEvidenceBadge,
  onClickEvidenceSegment,
}: ReviewPassagePaneProps) {
  const fontConfig = FONT_SIZE_CONFIG[fontSize];
  const isMultiPassage = passages.length > 1;

  const passageHighlights = useMemo(
    () =>
      highlights.filter(
        (h) => h.passageNumber === activePassage.passageNumber,
      ),
    [highlights, activePassage.passageNumber],
  );

  const evidencesByParagraph = useMemo(() => {
    const map = new Map<number, ParagraphEvidenceSpan[]>();
    for (const g of activePassage.questionGroups) {
      for (const q of g.questions) {
        const loc = locatedEvidenceByQuestion.get(q.questionNumber);
        if (
          loc &&
          loc.found &&
          loc.passageNumber === activePassage.passageNumber &&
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
    }
    return map;
  }, [activePassage, locatedEvidenceByQuestion]);

  return (
    <section
      aria-label={`Bài đọc xem lại Passage ${activePassage.passageNumber}`}
      style={{
        backgroundColor: themeTokens.surfaceBg,
        color: themeTokens.ink,
      }}
      className="flex h-full min-h-0 flex-col"
    >
      {/* Passage Sub-header & Legend */}
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="shrink-0 border-b px-3 py-2 sm:px-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isMultiPassage ? (
            <div
              role="group"
              aria-label="Chọn Passage để đối chiếu"
              className="flex flex-wrap items-center gap-1.5"
            >
              {passages.map((p) => {
                const isCurrent =
                  p.passageNumber === activePassage.passageNumber;
                const range = getReviewPassageRange(p);
                return (
                  <button
                    key={p.passageNumber}
                    type="button"
                    data-testid={`review-passage-tab-${p.passageNumber}`}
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
                    <span className="opacity-85">
                      ({range.startQuestion}–{range.endQuestion})
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <BookOpen
                className="h-3.5 w-3.5 shrink-0"
                style={{
                  color:
                    themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
                }}
                aria-hidden="true"
              />
              <span
                style={{
                  color:
                    themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
                }}
              >
                Reading Passage {activePassage.passageNumber}
              </span>
            </div>
          )}

          {/* Visual Distinction Legend */}
          <div className="hidden flex-wrap items-center gap-3 text-[11px] font-medium sm:flex">
            <span
              className="inline-flex items-center gap-1.5"
              style={{ color: themeTokens.inkMuted }}
            >
              <span
                aria-hidden="true"
                style={{
                  backgroundColor: themeTokens.highlights.yellow.bg,
                  borderColor: themeTokens.highlights.yellow.swatch,
                }}
                className="inline-block h-3 w-3 rounded-xs border"
              />
              <Highlighter className="h-3 w-3" aria-hidden="true" />
              <span className="tabular-nums">
                Highlight cá nhân ({passageHighlights.length})
              </span>
            </span>

            <span
              className="inline-flex items-center gap-1.5"
              style={{ color: themeTokens.inkMuted }}
            >
              <span
                aria-hidden="true"
                style={{
                  backgroundColor: themeTokens.evidence.badgeBg,
                  color: themeTokens.evidence.badgeInk,
                }}
                className="inline-flex items-center rounded px-1 py-0.5 text-[9px] font-bold leading-none"
              >
                [Câu N]
              </span>
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              <span>Dẫn chứng (bấm để tới câu)</span>
            </span>
          </div>
        </div>
      </div>

      {/* Scrollable Passage Content */}
      <div
        ref={scrollContainerRef}
        data-testid="review-passage-scroll-container"
        onScroll={(e) =>
          onScrollPositionChange(
            activePassage.passageNumber,
            e.currentTarget.scrollTop,
          )
        }
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-7 sm:py-6"
      >
        <article className="mx-auto max-w-3xl space-y-5 pb-10">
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
              const paraEvidences = evidencesByParagraph.get(idx) ?? [];
              const segments = buildEvidenceOverlaySegments(
                paragraph.content,
                paraHighlights,
                paraEvidences,
                activeEvidenceQuestionNumber,
              );

              return (
                <div
                  key={`${activePassage.passageNumber}-p-${idx}`}
                  data-paragraph-index={idx}
                  data-paragraph-label={paragraph.label ?? ""}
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
                    data-review-paragraph-index={idx}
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
                      } else if (hlPalette && !hasEvidence) {
                        segmentNode = (
                          <mark
                            data-passage-segment="true"
                            data-highlight-id={hl?.id}
                            data-highlight-color={hl?.color}
                            style={{
                              backgroundColor: hlPalette.bg,
                              color: hlPalette.ink,
                            }}
                            className="rounded-[3px] px-0.5"
                          >
                            {seg.text}
                          </mark>
                        );
                      } else {
                        const underlineWidth = seg.isActiveEvidence ? 3 : 2;
                        const styleObj = hlPalette
                          ? {
                              backgroundColor: hlPalette.bg,
                              color: hlPalette.ink,
                              borderBottom: `${underlineWidth}px solid ${themeTokens.evidence.underline}`,
                              boxShadow: isFlashing
                                ? `0 0 0 2px ${themeTokens.evidence.border}`
                                : undefined,
                            }
                          : {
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
                            };

                        segmentNode = (
                          <mark
                            data-passage-segment="true"
                            data-highlight-id={hl?.id}
                            data-highlight-color={hl?.color}
                            data-evidence-questions={seg.evidenceQuestionNumbers.join(
                              " ",
                            )}
                            data-evidence-active={
                              seg.isActiveEvidence ? "true" : "false"
                            }
                            data-evidence-flash={isFlashing ? "true" : "false"}
                            style={styleObj}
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
                                data-testid={`evidence-badge-${qNum}`}
                                data-evidence-badge={qNum}
                                data-evidence-active={
                                  isBadgeActive ? "true" : "false"
                                }
                                data-evidence-flash={
                                  isBadgeFlash ? "true" : "false"
                                }
                                aria-label={`Xem giải thích Câu ${qNum}`}
                                onClick={() => onClickEvidenceBadge(qNum)}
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
              );
            })}
          </div>
        </article>
      </div>
    </section>
  );
}
