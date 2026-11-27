"use client";

import { BookOpen, GripVertical, HelpCircle, Type } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import {
  locateAllEvidenceInPassage,
  type LocatedQuestionEvidence,
} from "@/lib/evidence-locator";
import {
  EXAM_FONT_SIZES,
  EXAM_THEMES,
  EXAM_THEME_CONFIG,
  isValidExamFontSize,
  isValidExamTheme,
  type ExamFontSize,
  type ExamTheme,
} from "@/lib/exam-theme";
import type { AttemptResultDTO, ReviewQuestionDetail } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";
import { ReviewPassagePane } from "./review-passage-pane";
import {
  matchesReviewFilter,
  ReviewQuestionsPane,
  type ReviewAnswerFilter,
} from "./review-questions-pane";

const EXAM_PREFS_STORAGE_KEY = "ielts-studio-exam-prefs-v1";

type ReviewMobileTab = "passage" | "questions";

interface StoredExamPrefs {
  fontSize?: unknown;
  theme?: unknown;
  showSeconds?: unknown;
}

export interface ReviewJumpRequest {
  questionNumber: number;
  nonce: number;
}

interface ReviewSplitWorkspaceProps {
  result: AttemptResultDTO;
  initialJumpRequest: ReviewJumpRequest | null;
}

function subscribeDesktopMedia(onChange: () => void): () => void {
  const mql = window.matchMedia("(min-width: 1024px)");
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function getDesktopSnapshot(): boolean {
  return window.matchMedia("(min-width: 1024px)").matches;
}

function getDesktopServerSnapshot(): boolean {
  return true;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readStoredExamPrefs(): { fontSize: ExamFontSize; theme: ExamTheme } {
  try {
    const raw = window.localStorage.getItem(EXAM_PREFS_STORAGE_KEY);
    if (!raw) return { fontSize: "M", theme: "light" };
    const parsed = JSON.parse(raw) as StoredExamPrefs;
    return {
      fontSize: isValidExamFontSize(parsed.fontSize) ? parsed.fontSize : "M",
      theme: isValidExamTheme(parsed.theme) ? parsed.theme : "light",
    };
  } catch {
    return { fontSize: "M", theme: "light" };
  }
}

function persistExamStylePrefs(fontSize: ExamFontSize, theme: ExamTheme) {
  try {
    const raw = window.localStorage.getItem(EXAM_PREFS_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    window.localStorage.setItem(
      EXAM_PREFS_STORAGE_KEY,
      JSON.stringify({
        ...(existing && typeof existing === "object" ? existing : {}),
        fontSize,
        theme,
      }),
    );
  } catch {
    // Ignore storage restrictions
  }
}

function findInitialPassageNumber(
  result: AttemptResultDTO,
  jumpQuestionNumber: number | undefined,
): number {
  if (jumpQuestionNumber !== undefined) {
    const match = result.questions.find(
      (q) => q.questionNumber === jumpQuestionNumber,
    );
    if (match) return match.passageNumber;
  }
  return result.passages[0]?.passageNumber ?? 1;
}

export function ReviewSplitWorkspace({
  result,
  initialJumpRequest,
}: ReviewSplitWorkspaceProps) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getDesktopServerSnapshot,
  );

  const [fontSize, setFontSize] = useState<ExamFontSize>("M");
  const [theme, setTheme] = useState<ExamTheme>("light");
  const [activePassageNumber, setActivePassageNumber] = useState<number>(() =>
    findInitialPassageNumber(result, initialJumpRequest?.questionNumber),
  );
  const [reviewMobileTab, setReviewMobileTab] =
    useState<ReviewMobileTab>("passage");
  const [reviewFilter, setReviewFilter] = useState<ReviewAnswerFilter>("ALL");

  const [activeEvidenceQuestionNumber, setActiveEvidenceQuestionNumber] =
    useState<number | null>(initialJumpRequest?.questionNumber ?? null);
  const [flashEvidenceQuestionNumber, setFlashEvidenceQuestionNumber] =
    useState<number | null>(null);
  const [flashReviewQuestionNumber, setFlashReviewQuestionNumber] = useState<
    number | null
  >(null);

  const [pendingEvidenceScroll, setPendingEvidenceScroll] = useState<{
    questionNumber: number;
    passageNumber: number;
    nonce: number;
  } | null>(null);
  const [pendingQuestionScroll, setPendingQuestionScroll] = useState<{
    questionNumber: number;
    nonce: number;
  } | null>(null);

  const passageScrollRef = useRef<HTMLDivElement | null>(null);
  const questionsScrollRef = useRef<HTMLDivElement | null>(null);
  const passageScrollPositionsRef = useRef<Record<number, number>>({});
  const questionsScrollPositionRef = useRef<number>(0);
  const isRestoringScrollRef = useRef(false);
  const pendingEvidenceScrollRef = useRef<{
    questionNumber: number;
    passageNumber: number;
    nonce: number;
  } | null>(null);
  const pendingQuestionScrollRef = useRef<{
    questionNumber: number;
    nonce: number;
  } | null>(null);
  const scrollNonceRef = useRef(0);
  const handledInitialNonceRef = useRef(0);
  const evidenceFlashTimerRef = useRef<number | null>(null);
  const questionFlashTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const stored = readStoredExamPrefs();
    setFontSize(stored.fontSize);
    setTheme(stored.theme);
  }, []);

  useEffect(() => {
    return () => {
      if (evidenceFlashTimerRef.current !== null) {
        window.clearTimeout(evidenceFlashTimerRef.current);
      }
      if (questionFlashTimerRef.current !== null) {
        window.clearTimeout(questionFlashTimerRef.current);
      }
    };
  }, []);

  const themeTokens = EXAM_THEME_CONFIG[theme];

  const activePassage =
    result.passages.find((p) => p.passageNumber === activePassageNumber) ??
    result.passages[0];

  const questionByNumber = useMemo(() => {
    const map = new Map<number, ReviewQuestionDetail>();
    for (const q of result.questions) {
      map.set(q.questionNumber, q);
    }
    return map;
  }, [result.questions]);

  const locatedEvidenceByQuestion = useMemo(() => {
    const map = new Map<number, LocatedQuestionEvidence>();
    for (const p of result.passages) {
      const items = locateAllEvidenceInPassage(p);
      for (const item of items) {
        map.set(item.questionNumber, item);
      }
    }
    return map;
  }, [result.passages]);

  const triggerEvidenceFlash = useCallback((questionNumber: number) => {
    if (evidenceFlashTimerRef.current !== null) {
      window.clearTimeout(evidenceFlashTimerRef.current);
    }
    setFlashEvidenceQuestionNumber(questionNumber);
    evidenceFlashTimerRef.current = window.setTimeout(() => {
      setFlashEvidenceQuestionNumber(null);
      evidenceFlashTimerRef.current = null;
    }, 1500);
  }, []);

  const triggerQuestionFlash = useCallback((questionNumber: number) => {
    if (questionFlashTimerRef.current !== null) {
      window.clearTimeout(questionFlashTimerRef.current);
    }
    setFlashReviewQuestionNumber(questionNumber);
    questionFlashTimerRef.current = window.setTimeout(() => {
      setFlashReviewQuestionNumber(null);
      questionFlashTimerRef.current = null;
    }, 1500);
  }, []);

  const flushCurrentScrollPositions = useCallback(() => {
    if (
      (isDesktop || reviewMobileTab === "passage") &&
      passageScrollRef.current
    ) {
      passageScrollPositionsRef.current[activePassageNumber] =
        passageScrollRef.current.scrollTop;
    }
    if (
      (isDesktop || reviewMobileTab === "questions") &&
      questionsScrollRef.current
    ) {
      questionsScrollPositionRef.current =
        questionsScrollRef.current.scrollTop;
    }
  }, [activePassageNumber, isDesktop, reviewMobileTab]);

  // Bảo toàn vị trí cuộn thủ công khi chuyển tab Mobile hoặc đổi Passage
  useLayoutEffect(() => {
    isRestoringScrollRef.current = true;

    if (
      passageScrollRef.current &&
      pendingEvidenceScrollRef.current === null
    ) {
      passageScrollRef.current.scrollTop =
        passageScrollPositionsRef.current[activePassageNumber] ?? 0;
    }
    if (
      questionsScrollRef.current &&
      pendingQuestionScrollRef.current === null
    ) {
      questionsScrollRef.current.scrollTop =
        questionsScrollPositionRef.current;
    }

    const frameId = requestAnimationFrame(() => {
      isRestoringScrollRef.current = false;
    });
    return () => cancelAnimationFrame(frameId);
  }, [isDesktop, activePassageNumber, reviewMobileTab]);

  // Tự cuộn Chiều thuận: từ Câu hỏi -> đúng Passage + vùng dẫn chứng [Câu N]
  const handleLocateEvidence = useCallback(
    (questionNumber: number) => {
      flushCurrentScrollPositions();
      const targetQuestion = questionByNumber.get(questionNumber);
      const targetPassage =
        targetQuestion?.passageNumber ?? result.passages[0]?.passageNumber ?? 1;

      scrollNonceRef.current += 1;
      const req = {
        questionNumber,
        passageNumber: targetPassage,
        nonce: scrollNonceRef.current,
      };
      pendingEvidenceScrollRef.current = req;
      setPendingEvidenceScroll(req);
      setActiveEvidenceQuestionNumber(questionNumber);
      triggerEvidenceFlash(questionNumber);

      if (targetPassage !== activePassageNumber) {
        setActivePassageNumber(targetPassage);
      }
      if (!isDesktop && reviewMobileTab !== "passage") {
        setReviewMobileTab("passage");
      }
    },
    [
      activePassageNumber,
      flushCurrentScrollPositions,
      isDesktop,
      questionByNumber,
      result.passages,
      reviewMobileTab,
      triggerEvidenceFlash,
    ],
  );

  // Tự cuộn Chiều ngược: từ [Câu N] / vùng dẫn chứng trên Bài đọc -> Câu hỏi cột phải
  const handleJumpFromEvidenceToQuestion = useCallback(
    (questionNumber: number) => {
      flushCurrentScrollPositions();
      const targetQuestion = questionByNumber.get(questionNumber);
      if (
        reviewFilter !== "ALL" &&
        (!targetQuestion || !matchesReviewFilter(targetQuestion, reviewFilter))
      ) {
        setReviewFilter("ALL");
      }

      if (!isDesktop && reviewMobileTab !== "questions") {
        setReviewMobileTab("questions");
      }

      scrollNonceRef.current += 1;
      const req = {
        questionNumber,
        nonce: scrollNonceRef.current,
      };
      pendingQuestionScrollRef.current = req;
      setPendingQuestionScroll(req);
      setActiveEvidenceQuestionNumber(questionNumber);
      triggerQuestionFlash(questionNumber);
    },
    [
      flushCurrentScrollPositions,
      isDesktop,
      questionByNumber,
      reviewFilter,
      reviewMobileTab,
      triggerQuestionFlash,
    ],
  );

  const handleClickEvidenceSegment = useCallback(
    (questionNumbers: number[]) => {
      if (questionNumbers.length === 0) return;
      const target =
        activeEvidenceQuestionNumber !== null &&
        questionNumbers.includes(activeEvidenceQuestionNumber)
          ? activeEvidenceQuestionNumber
          : questionNumbers[0];
      handleJumpFromEvidenceToQuestion(target);
    },
    [activeEvidenceQuestionNumber, handleJumpFromEvidenceToQuestion],
  );

  // Kích hoạt nhảy dẫn chứng nếu đi từ nút "Xem dẫn chứng" ở bảng Tổng quan
  useEffect(() => {
    if (!initialJumpRequest) return;
    if (initialJumpRequest.nonce === handledInitialNonceRef.current) return;
    handledInitialNonceRef.current = initialJumpRequest.nonce;
    handleLocateEvidence(initialJumpRequest.questionNumber);
  }, [initialJumpRequest, handleLocateEvidence]);

  // Thực thi cuộn mượt chiều thuận sau khi DOM Passage/Tab đích đã render
  useEffect(() => {
    if (!pendingEvidenceScroll) return;
    if (!isDesktop && reviewMobileTab !== "passage") return;
    if (activePassageNumber !== pendingEvidenceScroll.passageNumber) return;

    const qNum = pendingEvidenceScroll.questionNumber;
    const loc = locatedEvidenceByQuestion.get(qNum);
    const container = passageScrollRef.current;

    pendingEvidenceScrollRef.current = null;
    setPendingEvidenceScroll(null);

    if (!container) return;
    if (loc && !loc.found && loc.paragraphIndex === null) {
      return;
    }

    const badgeEl = container.querySelector<HTMLElement>(
      `[data-evidence-badge="${qNum}"]`,
    );
    const markEl =
      badgeEl ??
      container.querySelector<HTMLElement>(
        `[data-evidence-questions~="${qNum}"]`,
      ) ??
      (loc && loc.paragraphIndex !== null
        ? container.querySelector<HTMLElement>(
            `[data-paragraph-index="${loc.paragraphIndex}"]`,
          )
        : null);

    if (!markEl) return;

    const isTallMark =
      markEl.getBoundingClientRect().height > container.clientHeight - 16;

    markEl.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: isTallMark ? "start" : "center",
    });
  }, [
    pendingEvidenceScroll,
    activePassageNumber,
    reviewMobileTab,
    isDesktop,
    locatedEvidenceByQuestion,
  ]);

  // Thực thi cuộn mượt chiều ngược sau khi DOM #review-question-N đã render (kể cả sau reset filter)
  useEffect(() => {
    if (!pendingQuestionScroll) return;
    if (!isDesktop && reviewMobileTab !== "questions") return;

    const targetEl = document.getElementById(
      `review-question-${pendingQuestionScroll.questionNumber}`,
    );
    if (!targetEl) {
      return;
    }

    const container = questionsScrollRef.current;
    pendingQuestionScrollRef.current = null;
    setPendingQuestionScroll(null);

    const isTallTarget =
      container !== null &&
      targetEl.getBoundingClientRect().height > container.clientHeight - 16;

    targetEl.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: isTallTarget ? "start" : "center",
    });
  }, [pendingQuestionScroll, reviewFilter, reviewMobileTab, isDesktop]);

  const handlePassageScrollChange = useCallback(
    (passageNumber: number, scrollTop: number) => {
      if (isRestoringScrollRef.current) return;
      if (!isDesktop && reviewMobileTab !== "passage") return;
      passageScrollPositionsRef.current[passageNumber] = scrollTop;
    },
    [isDesktop, reviewMobileTab],
  );

  const handleQuestionsScrollChange = useCallback(
    (scrollTop: number) => {
      if (isRestoringScrollRef.current) return;
      if (!isDesktop && reviewMobileTab !== "questions") return;
      questionsScrollPositionRef.current = scrollTop;
    },
    [isDesktop, reviewMobileTab],
  );

  const handleSelectPassage = (passageNumber: number) => {
    if (passageNumber === activePassageNumber) return;
    flushCurrentScrollPositions();
    pendingEvidenceScrollRef.current = null;
    setPendingEvidenceScroll(null);
    setActivePassageNumber(passageNumber);
  };

  const handleSelectMobileTab = (nextTab: ReviewMobileTab) => {
    if (nextTab === reviewMobileTab) return;
    flushCurrentScrollPositions();
    setReviewMobileTab(nextTab);
  };

  const handleFontSizeChange = (nextSize: ExamFontSize) => {
    setFontSize(nextSize);
    persistExamStylePrefs(nextSize, theme);
  };

  const handleThemeChange = (nextTheme: ExamTheme) => {
    setTheme(nextTheme);
    persistExamStylePrefs(fontSize, nextTheme);
  };

  if (!activePassage) {
    return null;
  }

  return (
    <div
      data-testid="review-split-workspace"
      data-review-theme={theme}
      data-review-font-size={fontSize}
      style={{
        backgroundColor: themeTokens.shellBg,
        color: themeTokens.ink,
        colorScheme: themeTokens.colorScheme,
      }}
      className="flex min-h-0 flex-1 flex-col overflow-hidden"
    >
      {/* Reading Preferences Bar (Font Size + Theme) */}
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 sm:px-5 sm:py-2"
      >
        <p
          style={{ color: themeTokens.inkMuted }}
          className="hidden text-xs font-medium lg:block"
        >
          Bấm{" "}
          <strong style={{ color: themeTokens.ink }}>
            &ldquo;Xem dẫn chứng&rdquo;
          </strong>{" "}
          ở câu hỏi để tự cuộn bài đọc, hoặc bấm{" "}
          <strong style={{ color: themeTokens.ink }}>[Câu N]</strong> trên bài
          đọc để chiếu ngược sang câu hỏi.
        </p>

        <div className="flex w-full flex-wrap items-center justify-between gap-2 lg:w-auto lg:justify-end">
          {/* Font Size Switcher */}
          <div
            role="group"
            aria-label="Cỡ chữ bài đọc xem lại"
            style={{
              backgroundColor: themeTokens.surfaceBg,
              borderColor: themeTokens.border,
            }}
            className="inline-flex items-center gap-0.5 rounded-lg border p-0.5"
          >
            <span
              style={{ color: themeTokens.inkMuted }}
              className="inline-flex items-center px-1.5 text-[11px] font-semibold"
              aria-hidden="true"
            >
              <Type className="h-3.5 w-3.5" />
            </span>
            {EXAM_FONT_SIZES.map((size) => {
              const active = fontSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  data-testid={`review-font-size-${size}`}
                  aria-pressed={active}
                  onClick={() => handleFontSizeChange(size)}
                  style={
                    active
                      ? {
                          backgroundColor: themeTokens.accent,
                          color: themeTokens.accentInk,
                        }
                      : { color: themeTokens.inkMuted }
                  }
                  className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-md px-1.5 text-xs font-bold cursor-pointer"
                >
                  {size}
                </button>
              );
            })}
          </div>

          {/* Theme Switcher */}
          <div
            role="group"
            aria-label="Chế độ nền đọc xem lại"
            style={{
              backgroundColor: themeTokens.surfaceBg,
              borderColor: themeTokens.border,
            }}
            className="inline-flex items-center gap-0.5 rounded-lg border p-0.5"
          >
            {EXAM_THEMES.map((tId) => {
              const active = theme === tId;
              const tMeta = EXAM_THEME_CONFIG[tId];
              return (
                <button
                  key={tId}
                  type="button"
                  data-testid={`review-theme-${tId}`}
                  aria-pressed={active}
                  onClick={() => handleThemeChange(tId)}
                  style={
                    active
                      ? {
                          backgroundColor: themeTokens.accent,
                          color: themeTokens.accentInk,
                        }
                      : { color: themeTokens.inkMuted }
                  }
                  className="inline-flex h-7 items-center justify-center rounded-md px-2 text-xs font-semibold cursor-pointer"
                >
                  {tMeta.shortLabel}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Desktop Resizable 2-Column Split vs Mobile Tabs */}
      {isDesktop ? (
        <Group
          orientation="horizontal"
          resizeTargetMinimumSize={{ coarse: 20, fine: 10 }}
          className="min-h-0 flex-1"
        >
          <Panel
            id="review-passage-panel"
            defaultSize="50%"
            minSize="28%"
            maxSize="72%"
            className="h-full"
          >
            <ReviewPassagePane
              passages={result.passages}
              activePassage={activePassage}
              highlights={result.highlights}
              locatedEvidenceByQuestion={locatedEvidenceByQuestion}
              activeEvidenceQuestionNumber={activeEvidenceQuestionNumber}
              flashEvidenceQuestionNumber={flashEvidenceQuestionNumber}
              fontSize={fontSize}
              themeTokens={themeTokens}
              scrollContainerRef={passageScrollRef}
              onSelectPassage={handleSelectPassage}
              onScrollPositionChange={handlePassageScrollChange}
              onClickEvidenceBadge={handleJumpFromEvidenceToQuestion}
              onClickEvidenceSegment={handleClickEvidenceSegment}
            />
          </Panel>

          <Separator
            id="review-divider"
            data-testid="review-resizer"
            aria-label="Kéo để thay đổi tỷ lệ chiều rộng giữa bài đọc và phần giải thích"
            style={{ backgroundColor: themeTokens.border }}
            className="group relative flex w-2 items-center justify-center transition-colors hover:bg-[#0F5C5C]/25 data-[separator=active]:bg-[#0F5C5C]/45 cursor-col-resize"
          >
            <span
              style={{
                backgroundColor: themeTokens.cardBg,
                borderColor: themeTokens.border,
                color: themeTokens.inkMuted,
              }}
              className="flex h-10 w-4 items-center justify-center rounded-full border shadow-xs"
            >
              <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Separator>

          <Panel
            id="review-questions-panel"
            defaultSize="50%"
            minSize="28%"
            maxSize="72%"
            className="h-full"
          >
            <ReviewQuestionsPane
              passages={result.passages}
              questions={result.questions}
              totalQuestions={result.totalQuestions}
              incorrectCount={result.incorrectCount}
              unansweredCount={result.unansweredCount}
              flaggedCount={result.flaggedCount}
              activeFilter={reviewFilter}
              onFilterChange={setReviewFilter}
              locatedEvidenceByQuestion={locatedEvidenceByQuestion}
              activeEvidenceQuestionNumber={activeEvidenceQuestionNumber}
              flashReviewQuestionNumber={flashReviewQuestionNumber}
              themeTokens={themeTokens}
              scrollContainerRef={questionsScrollRef}
              onScrollPositionChange={handleQuestionsScrollChange}
              onLocateEvidence={handleLocateEvidence}
            />
          </Panel>
        </Group>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            role="tablist"
            aria-label="Chuyển đổi giữa bài đọc và câu hỏi giải thích"
            style={{
              backgroundColor: themeTokens.cardBg,
              borderColor: themeTokens.border,
            }}
            className="grid shrink-0 grid-cols-2 border-b"
          >
            <button
              type="button"
              role="tab"
              id="review-mobile-tab-passage"
              data-testid="review-mobile-tab-passage"
              aria-selected={reviewMobileTab === "passage"}
              onClick={() => handleSelectMobileTab("passage")}
              style={
                reviewMobileTab === "passage"
                  ? {
                      color:
                        theme === "dark" ? "#7ADFD6" : themeTokens.accent,
                    }
                  : { color: themeTokens.inkMuted }
              }
              className={cn(
                "relative inline-flex h-10 items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer sm:h-11",
                reviewMobileTab === "passage" &&
                  "after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-current",
              )}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Bài đọc</span>
            </button>

            <button
              type="button"
              role="tab"
              id="review-mobile-tab-questions"
              data-testid="review-mobile-tab-questions"
              aria-selected={reviewMobileTab === "questions"}
              onClick={() => handleSelectMobileTab("questions")}
              style={
                reviewMobileTab === "questions"
                  ? {
                      color:
                        theme === "dark" ? "#7ADFD6" : themeTokens.accent,
                    }
                  : { color: themeTokens.inkMuted }
              }
              className={cn(
                "relative inline-flex h-10 items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer sm:h-11",
                reviewMobileTab === "questions" &&
                  "after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-current",
              )}
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Câu hỏi</span>
            </button>
          </div>

          <div className="relative min-h-0 flex-1 overflow-hidden">
            <div
              role="tabpanel"
              aria-labelledby="review-mobile-tab-passage"
              aria-hidden={reviewMobileTab !== "passage"}
              inert={reviewMobileTab !== "passage"}
              className={cn(
                "h-full w-full",
                reviewMobileTab === "passage"
                  ? "relative z-10 visible"
                  : "pointer-events-none invisible absolute inset-0 z-0",
              )}
            >
              <ReviewPassagePane
                passages={result.passages}
                activePassage={activePassage}
                highlights={result.highlights}
                locatedEvidenceByQuestion={locatedEvidenceByQuestion}
                activeEvidenceQuestionNumber={activeEvidenceQuestionNumber}
                flashEvidenceQuestionNumber={flashEvidenceQuestionNumber}
                fontSize={fontSize}
                themeTokens={themeTokens}
                scrollContainerRef={passageScrollRef}
                onSelectPassage={handleSelectPassage}
                onScrollPositionChange={handlePassageScrollChange}
                onClickEvidenceBadge={handleJumpFromEvidenceToQuestion}
                onClickEvidenceSegment={handleClickEvidenceSegment}
              />
            </div>

            <div
              role="tabpanel"
              aria-labelledby="review-mobile-tab-questions"
              aria-hidden={reviewMobileTab !== "questions"}
              inert={reviewMobileTab !== "questions"}
              className={cn(
                "h-full w-full",
                reviewMobileTab === "questions"
                  ? "relative z-10 visible"
                  : "pointer-events-none invisible absolute inset-0 z-0",
              )}
            >
              <ReviewQuestionsPane
                passages={result.passages}
                questions={result.questions}
                totalQuestions={result.totalQuestions}
                incorrectCount={result.incorrectCount}
                unansweredCount={result.unansweredCount}
                flaggedCount={result.flaggedCount}
                activeFilter={reviewFilter}
                onFilterChange={setReviewFilter}
                locatedEvidenceByQuestion={locatedEvidenceByQuestion}
                activeEvidenceQuestionNumber={activeEvidenceQuestionNumber}
                flashReviewQuestionNumber={flashReviewQuestionNumber}
                themeTokens={themeTokens}
                scrollContainerRef={questionsScrollRef}
                onScrollPositionChange={handleQuestionsScrollChange}
                onLocateEvidence={handleLocateEvidence}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
