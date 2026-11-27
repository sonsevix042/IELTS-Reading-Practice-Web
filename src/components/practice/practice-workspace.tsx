"use client";

import {
  AlertTriangle,
  BookOpen,
  Clock,
  GripVertical,
  HelpCircle,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Group, Panel, Separator } from "react-resizable-panels";
import type { ParagraphSelectionSlice } from "@/lib/dom-selection";
import {
  addOrUpdateHighlight,
  changeHighlightColor,
  clearPassageHighlights,
  EXAM_THEME_CONFIG,
  findPassageByQuestionNumber,
  formatCountdown,
  getInitialDurationSeconds,
  getInitialQuestionNumber,
  getTimerSeverity,
  isValidExamFontSize,
  isValidExamTheme,
  removeHighlight,
  type ExamFontSize,
  type ExamTheme,
  type HighlightColor,
  type TextHighlight,
} from "@/lib/exam-workspace";
import type { TestDetailDTO } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";
import { ExamTopbar } from "./exam-topbar";
import { PassagePane } from "./passage-pane";
import { QuestionPalette } from "./question-palette";
import { QuestionsPane } from "./questions-pane";

const EXAM_PREFS_STORAGE_KEY = "ielts-studio-exam-prefs-v1";

type MobileTab = "passage" | "questions";

interface StoredExamPrefs {
  fontSize?: unknown;
  theme?: unknown;
  showSeconds?: unknown;
}

interface PracticeWorkspaceProps {
  test: TestDetailDTO;
  selectedPassageNumber: number | null;
  warning: string | null;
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

function persistExamPrefs(prefs: {
  fontSize: ExamFontSize;
  theme: ExamTheme;
  showSeconds: boolean;
}) {
  try {
    window.localStorage.setItem(EXAM_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function PracticeWorkspace({
  test,
  selectedPassageNumber,
  warning,
}: PracticeWorkspaceProps) {
  const visiblePassages = useMemo(
    () =>
      selectedPassageNumber !== null
        ? test.passages.filter(
            (p) => p.passageNumber === selectedPassageNumber,
          )
        : test.passages,
    [test.passages, selectedPassageNumber],
  );

  const initialPassageNumber =
    selectedPassageNumber ?? visiblePassages[0]?.passageNumber ?? 1;
  const initialQuestionNumber = getInitialQuestionNumber(
    visiblePassages,
    initialPassageNumber,
  );
  const initialDurationSeconds = getInitialDurationSeconds(
    test.durationSeconds,
    test.mode,
    selectedPassageNumber,
  );

  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getDesktopServerSnapshot,
  );

  const [activePassageNumber, setActivePassageNumber] =
    useState<number>(initialPassageNumber);
  const [activeQuestionNumber, setActiveQuestionNumber] = useState<number>(
    initialQuestionNumber,
  );
  const [mobileTab, setMobileTab] = useState<MobileTab>("passage");
  const [warningDismissed, setWarningDismissed] = useState(false);

  const [fontSize, setFontSize] = useState<ExamFontSize>("M");
  const [theme, setTheme] = useState<ExamTheme>("light");
  const [showSeconds, setShowSeconds] = useState<boolean>(true);

  const [highlights, setHighlights] = useState<TextHighlight[]>([]);
  const [flaggedQuestions, setFlaggedQuestions] = useState<Set<number>>(
    () => new Set(),
  );
  const [pendingScrollQuestion, setPendingScrollQuestion] = useState<
    number | null
  >(null);
  const [flashQuestionNumber, setFlashQuestionNumber] = useState<number | null>(
    null,
  );

  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    initialDurationSeconds,
  );
  const [expiredModalDismissed, setExpiredModalDismissed] = useState(false);

  const passageScrollRef = useRef<HTMLDivElement>(null);
  const questionsScrollRef = useRef<HTMLDivElement>(null);
  const scrollPositionsRef = useRef<
    Record<number, { passage: number; questions: number }>
  >({});
  const pendingScrollQuestionRef = useRef<number | null>(null);
  const isRestoringScrollRef = useRef(false);
  const highlightIdSeqRef = useRef(0);
  const expiredDialogRef = useRef<HTMLDialogElement>(null);
  const expiredTitleId = useId();

  const themeTokens = EXAM_THEME_CONFIG[theme];

  const activePassage =
    visiblePassages.find((p) => p.passageNumber === activePassageNumber) ??
    visiblePassages[0];

  const isFullTestMultiPassage =
    test.mode === "FULL_TEST" &&
    selectedPassageNumber === null &&
    visiblePassages.length > 1;

  // Hydrate user preferences from localStorage after mount (SSR-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(EXAM_PREFS_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredExamPrefs;
      if (isValidExamFontSize(parsed.fontSize)) {
        setFontSize(parsed.fontSize);
      }
      if (isValidExamTheme(parsed.theme)) {
        setTheme(parsed.theme);
      }
      if (typeof parsed.showSeconds === "boolean") {
        setShowSeconds(parsed.showSeconds);
      }
    } catch {
      // Ignore corrupt localStorage payloads
    }
  }, []);

  // Anti-drift countdown timer anchored on Date.now()
  useEffect(() => {
    const endTimeMs = Date.now() + initialDurationSeconds * 1000;

    const syncRemaining = () => {
      const next = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000));
      setRemainingSeconds(next);
    };

    syncRemaining();
    const intervalId = window.setInterval(syncRemaining, 250);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        syncRemaining();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [initialDurationSeconds]);

  // Open expired modal once when remainingSeconds hits 0
  useEffect(() => {
    const dialog = expiredDialogRef.current;
    if (!dialog) return;

    if (remainingSeconds === 0 && !expiredModalDismissed) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [remainingSeconds, expiredModalDismissed]);

  useEffect(() => {
    const dialog = expiredDialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      setExpiredModalDismissed(true);
    };

    dialog.addEventListener("close", handleClose);

    let pressedOutside = false;
    let removeFallback: (() => void) | null = null;

    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const isOutside = (e: PointerEvent) => {
        const rect = dialog.getBoundingClientRect();
        return (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onPointerDown);
      dialog.addEventListener("pointerup", onPointerUp);
      removeFallback = () => {
        dialog.removeEventListener("pointerdown", onPointerDown);
        dialog.removeEventListener("pointerup", onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      if (removeFallback) removeFallback();
    };
  }, []);

  // Restore scrollTop synchronously before paint on layout/passage/tab changes
  useLayoutEffect(() => {
    isRestoringScrollRef.current = true;
    const saved = scrollPositionsRef.current[activePassageNumber] ?? {
      passage: 0,
      questions: 0,
    };

    if (passageScrollRef.current) {
      passageScrollRef.current.scrollTop = saved.passage;
    }
    if (
      questionsScrollRef.current &&
      pendingScrollQuestionRef.current === null
    ) {
      questionsScrollRef.current.scrollTop = saved.questions;
    }

    const frameId = requestAnimationFrame(() => {
      isRestoringScrollRef.current = false;
    });
    return () => cancelAnimationFrame(frameId);
  }, [isDesktop, activePassageNumber, mobileTab]);

  // Execute smooth scroll to #question-N after Passage/Mobile Tab DOM has rendered
  useEffect(() => {
    if (pendingScrollQuestion === null) return;
    if (!isDesktop && mobileTab !== "questions") return;

    const targetPassage = findPassageByQuestionNumber(
      visiblePassages,
      pendingScrollQuestion,
    );
    if (targetPassage !== null && targetPassage !== activePassageNumber) {
      return;
    }

    const el = document.getElementById(`question-${pendingScrollQuestion}`);
    if (!el) return;

    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setFlashQuestionNumber(pendingScrollQuestion);
    pendingScrollQuestionRef.current = null;
    setPendingScrollQuestion(null);
  }, [
    pendingScrollQuestion,
    activePassageNumber,
    mobileTab,
    isDesktop,
    visiblePassages,
  ]);

  useEffect(() => {
    if (flashQuestionNumber === null) return;
    const timer = window.setTimeout(() => {
      setFlashQuestionNumber(null);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [flashQuestionNumber]);

  const handleFontSizeChange = (nextSize: ExamFontSize) => {
    setFontSize(nextSize);
    persistExamPrefs({ fontSize: nextSize, theme, showSeconds });
  };

  const handleThemeChange = (nextTheme: ExamTheme) => {
    setTheme(nextTheme);
    persistExamPrefs({ fontSize, theme: nextTheme, showSeconds });
  };

  const handleToggleShowSeconds = () => {
    setShowSeconds((prev) => {
      const next = !prev;
      persistExamPrefs({ fontSize, theme, showSeconds: next });
      return next;
    });
  };

  const handlePassageScrollChange = useCallback(
    (passageNumber: number, scrollTop: number) => {
      if (isRestoringScrollRef.current) return;
      if (!isDesktop && mobileTab !== "passage") return;
      const current = scrollPositionsRef.current[passageNumber] ?? {
        passage: 0,
        questions: 0,
      };
      scrollPositionsRef.current[passageNumber] = {
        ...current,
        passage: scrollTop,
      };
    },
    [isDesktop, mobileTab],
  );

  const handleQuestionsScrollChange = useCallback(
    (passageNumber: number, scrollTop: number) => {
      if (isRestoringScrollRef.current) return;
      if (!isDesktop && mobileTab !== "questions") return;
      const current = scrollPositionsRef.current[passageNumber] ?? {
        passage: 0,
        questions: 0,
      };
      scrollPositionsRef.current[passageNumber] = {
        ...current,
        questions: scrollTop,
      };
    },
    [isDesktop, mobileTab],
  );

  const handleAddHighlights = useCallback(
    (slices: ParagraphSelectionSlice[], color: HighlightColor) => {
      setHighlights((prev) => {
        let next = prev;
        for (const slice of slices) {
          highlightIdSeqRef.current += 1;
          next = addOrUpdateHighlight(next, {
            id: `hl-${highlightIdSeqRef.current}`,
            passageNumber: activePassageNumber,
            paragraphIndex: slice.paragraphIndex,
            startOffset: slice.startOffset,
            endOffset: slice.endOffset,
            color,
          });
        }
        return next;
      });
    },
    [activePassageNumber],
  );

  const handleChangeHighlightColor = useCallback(
    (id: string, color: HighlightColor) => {
      setHighlights((prev) => changeHighlightColor(prev, id, color));
    },
    [],
  );

  const handleRemoveHighlight = useCallback((id: string) => {
    setHighlights((prev) => removeHighlight(prev, id));
  }, []);

  const handleClearPassageHighlights = useCallback(() => {
    setHighlights((prev) => clearPassageHighlights(prev, activePassageNumber));
  }, [activePassageNumber]);

  const handleToggleFlag = useCallback((questionNumber: number) => {
    setFlaggedQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(questionNumber)) {
        next.delete(questionNumber);
      } else {
        next.add(questionNumber);
      }
      return next;
    });
  }, []);

  const flushCurrentScrollPositions = useCallback(() => {
    const current = scrollPositionsRef.current[activePassageNumber] ?? {
      passage: 0,
      questions: 0,
    };
    const nextPassage =
      isDesktop || mobileTab === "passage"
        ? (passageScrollRef.current?.scrollTop ?? current.passage)
        : current.passage;
    const nextQuestions =
      isDesktop || mobileTab === "questions"
        ? (questionsScrollRef.current?.scrollTop ?? current.questions)
        : current.questions;

    scrollPositionsRef.current[activePassageNumber] = {
      passage: nextPassage,
      questions: nextQuestions,
    };
  }, [activePassageNumber, isDesktop, mobileTab]);

  const handleJumpToQuestion = useCallback(
    (questionNumber: number) => {
      flushCurrentScrollPositions();
      const targetPassage = findPassageByQuestionNumber(
        visiblePassages,
        questionNumber,
      );
      setActiveQuestionNumber(questionNumber);
      pendingScrollQuestionRef.current = questionNumber;
      setPendingScrollQuestion(questionNumber);

      if (targetPassage !== null && targetPassage !== activePassageNumber) {
        setActivePassageNumber(targetPassage);
      }
      if (!isDesktop && mobileTab !== "questions") {
        setMobileTab("questions");
      }
    },
    [
      flushCurrentScrollPositions,
      visiblePassages,
      activePassageNumber,
      isDesktop,
      mobileTab,
    ],
  );

  const handleSelectPassage = (passageNumber: number) => {
    if (passageNumber === activePassageNumber) return;
    flushCurrentScrollPositions();
    pendingScrollQuestionRef.current = null;
    setPendingScrollQuestion(null);
    setActivePassageNumber(passageNumber);
    const firstQ = getInitialQuestionNumber(visiblePassages, passageNumber);
    setActiveQuestionNumber(firstQ);
  };

  const handleSelectMobileTab = (nextTab: MobileTab) => {
    if (nextTab === mobileTab) return;
    flushCurrentScrollPositions();
    setMobileTab(nextTab);
  };

  if (!activePassage) {
    return null;
  }

  const timerSeverity = getTimerSeverity(remainingSeconds);
  const formattedTime = formatCountdown(remainingSeconds, showSeconds);
  const popoverDismissKey = `${isDesktop}-${activePassage.passageNumber}-${mobileTab}`;
  const closedByProps = { closedby: "any" } as Record<string, string>;

  return (
    <div
      data-testid="exam-workspace"
      data-exam-theme={theme}
      style={{
        backgroundColor: themeTokens.shellBg,
        color: themeTokens.ink,
        colorScheme: themeTokens.colorScheme,
      }}
      className="flex h-dvh flex-col overflow-hidden"
    >
      <ExamTopbar
        title={test.title}
        mode={test.mode}
        selectedPassageNumber={selectedPassageNumber}
        fontSize={fontSize}
        onFontSizeChange={handleFontSizeChange}
        theme={theme}
        onThemeChange={handleThemeChange}
        themeTokens={themeTokens}
        formattedTime={formattedTime}
        timerSeverity={timerSeverity}
        showSeconds={showSeconds}
        onToggleShowSeconds={handleToggleShowSeconds}
      />

      {warning && !warningDismissed ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="passage-warning-banner"
          style={{
            backgroundColor: theme === "dark" ? "#3B2B0F" : "#FEF6E6",
            borderColor: theme === "dark" ? "#D97706" : "#F1D59B",
            color: theme === "dark" ? "#FDE68A" : "#9A5B0B",
          }}
          className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2 text-xs sm:px-5 sm:text-sm"
        >
          <div className="flex min-w-0 items-center gap-2">
            <AlertTriangle
              className="h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p className="min-w-0 font-medium">{warning}</p>
          </div>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => setWarningDismissed(true)}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:opacity-75 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col overflow-hidden outline-none"
      >
        {isDesktop ? (
          <Group
            orientation="horizontal"
            resizeTargetMinimumSize={{ coarse: 20, fine: 10 }}
            className="min-h-0 flex-1"
          >
            <Panel
              id="passage-panel"
              defaultSize="50%"
              minSize="28%"
              maxSize="72%"
              className="h-full"
            >
              <PassagePane
                passages={visiblePassages}
                activePassage={activePassage}
                isFullTestMultiPassage={isFullTestMultiPassage}
                onSelectPassage={handleSelectPassage}
                highlights={highlights}
                onAddHighlights={handleAddHighlights}
                onChangeHighlightColor={handleChangeHighlightColor}
                onRemoveHighlight={handleRemoveHighlight}
                onClearPassageHighlights={handleClearPassageHighlights}
                fontSize={fontSize}
                themeTokens={themeTokens}
                scrollContainerRef={passageScrollRef}
                onScrollPositionChange={handlePassageScrollChange}
                popoverDismissKey={popoverDismissKey}
              />
            </Panel>

            <Separator
              id="exam-divider"
              data-testid="exam-resizer"
              aria-label="Kéo để thay đổi tỷ lệ chiều rộng giữa bài đọc và câu hỏi"
              style={{
                backgroundColor: themeTokens.border,
              }}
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
              id="questions-panel"
              defaultSize="50%"
              minSize="28%"
              maxSize="72%"
              className="h-full"
            >
              <QuestionsPane
                passage={activePassage}
                activeQuestionNumber={activeQuestionNumber}
                flashQuestionNumber={flashQuestionNumber}
                flaggedQuestions={flaggedQuestions}
                onToggleFlag={handleToggleFlag}
                onSelectQuestion={setActiveQuestionNumber}
                themeTokens={themeTokens}
                fontSize={fontSize}
                scrollContainerRef={questionsScrollRef}
                onScrollPositionChange={handleQuestionsScrollChange}
              />
            </Panel>
          </Group>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div
              role="tablist"
              aria-label="Chuyển đổi giữa bài đọc và câu hỏi"
              style={{
                backgroundColor: themeTokens.cardBg,
                borderColor: themeTokens.border,
              }}
              className="grid shrink-0 grid-cols-2 border-b"
            >
              <button
                type="button"
                role="tab"
                id="mobile-tab-passage"
                data-testid="mobile-tab-passage"
                aria-selected={mobileTab === "passage"}
                onClick={() => handleSelectMobileTab("passage")}
                style={
                  mobileTab === "passage"
                    ? {
                        color:
                          theme === "dark" ? "#7ADFD6" : themeTokens.accent,
                      }
                    : { color: themeTokens.inkMuted }
                }
                className={cn(
                  "relative inline-flex h-11 items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer",
                  mobileTab === "passage" &&
                    "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-current",
                )}
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Bài đọc</span>
              </button>

              <button
                type="button"
                role="tab"
                id="mobile-tab-questions"
                data-testid="mobile-tab-questions"
                aria-selected={mobileTab === "questions"}
                onClick={() => handleSelectMobileTab("questions")}
                style={
                  mobileTab === "questions"
                    ? {
                        color:
                          theme === "dark" ? "#7ADFD6" : themeTokens.accent,
                      }
                    : { color: themeTokens.inkMuted }
                }
                className={cn(
                  "relative inline-flex h-11 items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer",
                  mobileTab === "questions" &&
                    "after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-current",
                )}
              >
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>Câu hỏi</span>
              </button>
            </div>

            <div className="relative min-h-0 flex-1 overflow-hidden">
              <div
                role="tabpanel"
                aria-labelledby="mobile-tab-passage"
                aria-hidden={mobileTab !== "passage"}
                inert={mobileTab !== "passage"}
                className={cn(
                  "h-full w-full",
                  mobileTab === "passage"
                    ? "relative z-10 visible"
                    : "pointer-events-none invisible absolute inset-0 z-0",
                )}
              >
                <PassagePane
                  passages={visiblePassages}
                  activePassage={activePassage}
                  isFullTestMultiPassage={isFullTestMultiPassage}
                  onSelectPassage={handleSelectPassage}
                  highlights={highlights}
                  onAddHighlights={handleAddHighlights}
                  onChangeHighlightColor={handleChangeHighlightColor}
                  onRemoveHighlight={handleRemoveHighlight}
                  onClearPassageHighlights={handleClearPassageHighlights}
                  fontSize={fontSize}
                  themeTokens={themeTokens}
                  scrollContainerRef={passageScrollRef}
                  onScrollPositionChange={handlePassageScrollChange}
                  popoverDismissKey={popoverDismissKey}
                />
              </div>

              <div
                role="tabpanel"
                aria-labelledby="mobile-tab-questions"
                aria-hidden={mobileTab !== "questions"}
                inert={mobileTab !== "questions"}
                className={cn(
                  "h-full w-full",
                  mobileTab === "questions"
                    ? "relative z-10 visible"
                    : "pointer-events-none invisible absolute inset-0 z-0",
                )}
              >
                <QuestionsPane
                  passage={activePassage}
                  activeQuestionNumber={activeQuestionNumber}
                  flashQuestionNumber={flashQuestionNumber}
                  flaggedQuestions={flaggedQuestions}
                  onToggleFlag={handleToggleFlag}
                  onSelectQuestion={setActiveQuestionNumber}
                  themeTokens={themeTokens}
                  fontSize={fontSize}
                  scrollContainerRef={questionsScrollRef}
                  onScrollPositionChange={handleQuestionsScrollChange}
                />
              </div>
            </div>
          </div>
        )}
      </main>

      <QuestionPalette
        passages={visiblePassages}
        activeQuestionNumber={activeQuestionNumber}
        flaggedQuestions={flaggedQuestions}
        onJumpToQuestion={handleJumpToQuestion}
        themeTokens={themeTokens}
      />

      <dialog
        ref={expiredDialogRef}
        aria-labelledby={expiredTitleId}
        data-testid="timer-expired-dialog"
        {...closedByProps}
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
          color: themeTokens.ink,
        }}
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border p-6 shadow-xl open:flex open:flex-col open:gap-4"
      >
        <div className="flex items-start gap-3">
          <div
            style={{
              backgroundColor:
                theme === "dark" ? "#3D1820" : "#FDECEC",
              color: theme === "dark" ? "#FECACA" : "#991B1B",
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          >
            <Clock className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 id={expiredTitleId} className="text-base font-bold sm:text-lg">
              Đã hết thời gian làm bài (00:00)
            </h2>
            <p
              style={{ color: themeTokens.inkMuted }}
              className="text-xs leading-relaxed sm:text-sm"
            >
              Thời lượng đếm ngược của phiên luyện tập đã kết thúc. Bạn có thể
              đóng thông báo để tiếp tục rà soát lại bài đọc và câu hỏi, hoặc
              quay lại Kho đề.
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            autoFocus
            data-testid="expired-modal-dismiss"
            onClick={() => expiredDialogRef.current?.close()}
            style={{
              backgroundColor: themeTokens.surfaceBg,
              borderColor: themeTokens.border,
              color: themeTokens.ink,
            }}
            className="inline-flex h-10 items-center justify-center rounded-lg border px-4 text-sm font-semibold transition-opacity hover:opacity-85 cursor-pointer"
          >
            Đóng &amp; xem lại đề
          </button>

          <Link
            href="/"
            data-testid="expired-modal-home"
            style={{
              backgroundColor: themeTokens.accent,
              color: themeTokens.accentInk,
            }}
            className="inline-flex h-10 items-center justify-center rounded-lg px-4 text-sm font-semibold transition-opacity hover:opacity-90"
          >
            Quay lại Kho đề
          </Link>
        </div>
      </dialog>
    </div>
  );
}