"use client";

import {
  AlertTriangle,
  BookOpen,
  GripVertical,
  HelpCircle,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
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
import type { ParagraphSelectionSlice } from "@/lib/dom-selection";
import {
  addOrUpdateHighlight,
  changeHighlightColor,
  clearExamDraft,
  clearPassageHighlights,
  computeSubmissionSummary,
  EXAM_THEME_CONFIG,
  findPassageByQuestionNumber,
  formatCountdown,
  getDefaultDurationSeconds,
  getExamDraftScopeKey,
  getExamDraftStorageKey,
  getInitialDurationSeconds,
  getInitialQuestionNumber,
  getMaxHighlightSequence,
  getTimerSeverity,
  hasMeaningfulDraftProgress,
  isValidExamFontSize,
  isValidExamTheme,
  loadExamDraft,
  removeHighlight,
  saveExamDraft,
  toggleMcqMultiSelection,
  type ExamDraftPayload,
  type ExamFontSize,
  type ExamTheme,
  type HighlightColor,
  type TextHighlight,
} from "@/lib/exam-workspace";
import type { SafeQuestionGroupDTO, TestDetailDTO } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";
import {
  ResumeDraftDialog,
  SubmitConfirmDialog,
  TimerExpiredDialog,
} from "./exam-dialogs";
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
  durationWarning?: string | null;
  initialDurationSeconds?: number;
  configuredDurationMinutes?: number;
  isCustomDuration?: boolean;
  isRetake?: boolean;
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
  durationWarning = null,
  initialDurationSeconds: initialDurationSecondsProp,
  configuredDurationMinutes: configuredDurationMinutesProp,
  isCustomDuration: isCustomDurationProp,
  isRetake = false,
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
  const defaultDurationSeconds = getDefaultDurationSeconds(
    test.durationSeconds,
    test.mode,
    selectedPassageNumber,
  );
  const initialDurationSeconds = getInitialDurationSeconds(
    test.durationSeconds,
    test.mode,
    selectedPassageNumber,
    initialDurationSecondsProp,
  );
  const configuredDurationMinutes =
    configuredDurationMinutesProp ??
    Math.max(1, Math.round(initialDurationSeconds / 60));
  const isCustomDuration =
    isCustomDurationProp ?? initialDurationSeconds !== defaultDurationSeconds;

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
  const [durationWarningDismissed, setDurationWarningDismissed] =
    useState(false);

  const [fontSize, setFontSize] = useState<ExamFontSize>("M");
  const [theme, setTheme] = useState<ExamTheme>("light");
  const [showSeconds, setShowSeconds] = useState<boolean>(true);

  const [highlights, setHighlights] = useState<TextHighlight[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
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
  const [draftChecked, setDraftChecked] = useState(false);
  const [pendingResumeDraft, setPendingResumeDraft] =
    useState<ExamDraftPayload | null>(null);
  const router = useRouter();
  const [submitConfirmOpen, setSubmitConfirmOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [expiredError, setExpiredError] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitReason, setSubmitReason] = useState<"manual" | "expired" | null>(
    null,
  );

  const passageScrollRef = useRef<HTMLDivElement>(null);
  const questionsScrollRef = useRef<HTMLDivElement>(null);
  const scrollPositionsRef = useRef<
    Record<number, { passage: number; questions: number }>
  >({});
  const pendingScrollQuestionRef = useRef<number | null>(null);
  const prevPassageRef = useRef<number>(initialPassageNumber);
  const isRestoringScrollRef = useRef(false);
  const highlightIdSeqRef = useRef(0);
  const remainingSecondsRef = useRef<number>(initialDurationSeconds);
  const pauseForResumeRef = useRef(false);
  const retakeHandledRef = useRef(false);
  const submitLockRef = useRef(false);
  const autoSubmitTriggeredRef = useRef(false);
  const latestExamDataRef = useRef({
    answers,
    flaggedQuestions,
    highlights,
  });
  latestExamDataRef.current = { answers, flaggedQuestions, highlights };

  const themeTokens = EXAM_THEME_CONFIG[theme];

  const activePassage =
    visiblePassages.find((p) => p.passageNumber === activePassageNumber) ??
    visiblePassages[0];

  const isFullTestMultiPassage =
    test.mode === "FULL_TEST" &&
    selectedPassageNumber === null &&
    visiblePassages.length > 1;

  const draftCustomDurationMinutes = isCustomDuration
    ? configuredDurationMinutes
    : null;
  const scopeKey = getExamDraftScopeKey(
    selectedPassageNumber,
    draftCustomDurationMinutes,
  );
  const draftStorageKey = getExamDraftStorageKey(
    test.slug,
    selectedPassageNumber,
    draftCustomDurationMinutes,
  );
  const draftContext = useMemo(
    () => ({
      testSlug: test.slug,
      scopeKey,
      maxDurationSeconds: initialDurationSeconds,
      visiblePassages,
    }),
    [test.slug, scopeKey, initialDurationSeconds, visiblePassages],
  );

  const submissionSummary = useMemo(
    () =>
      computeSubmissionSummary(visiblePassages, answers, flaggedQuestions),
    [visiblePassages, answers, flaggedQuestions],
  );

  const isTimerPaused =
    pendingResumeDraft !== null ||
    isSubmitted ||
    isSubmitting ||
    (submitConfirmOpen && submitError !== null);

  const submitAttemptToServer = useCallback(
    async (reason: "manual" | "expired", timeSpentSeconds: number) => {
      if (submitLockRef.current) {
        return;
      }
      submitLockRef.current = true;
      setIsSubmitting(true);
      if (reason === "manual") {
        setSubmitError(null);
      } else {
        setExpiredError(null);
      }

      const currentData = latestExamDataRef.current;
      const attemptMode =
        selectedPassageNumber !== null || test.mode === "SINGLE_PASSAGE"
          ? "SINGLE_PASSAGE"
          : "FULL_TEST";

      try {
        const res = await fetch("/api/attempts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testSlug: test.slug,
            mode: attemptMode,
            passageNumber: selectedPassageNumber,
            submitReason: reason,
            timeSpentSeconds,
            configuredDurationSeconds: initialDurationSeconds,
            answers: currentData.answers,
            flaggedQuestions: Array.from(currentData.flaggedQuestions).sort(
              (a, b) => a - b,
            ),
            highlights: currentData.highlights,
          }),
        });

        let payload: { attemptId?: string; error?: string } | null = null;
        try {
          payload = (await res.json()) as {
            attemptId?: string;
            error?: string;
          };
        } catch {
          payload = null;
        }

        if (!res.ok || !payload?.attemptId) {
          const message =
            payload?.error ??
            "Không thể chấm điểm lúc này. Vui lòng thử nộp lại.";
          submitLockRef.current = false;
          setIsSubmitting(false);
          if (reason === "manual") {
            setSubmitError(message);
          } else {
            setExpiredError(message);
          }
          return;
        }

        clearExamDraft(window.localStorage, draftStorageKey);
        setIsSubmitted(true);
        setSubmitReason(reason);
        router.push(`/result/${payload.attemptId}`);
      } catch {
        const fallbackMsg =
          "Lỗi kết nối máy chủ khi gửi bài. Vui lòng kiểm tra mạng và thử nộp lại.";
        submitLockRef.current = false;
        setIsSubmitting(false);
        if (reason === "manual") {
          setSubmitError(fallbackMsg);
        } else {
          setExpiredError(fallbackMsg);
        }
      }
    },
    [
      draftStorageKey,
      initialDurationSeconds,
      router,
      selectedPassageNumber,
      test.mode,
      test.slug,
    ],
  );

  const submitAttemptToServerRef = useRef(submitAttemptToServer);
  submitAttemptToServerRef.current = submitAttemptToServer;

  // Strip ?retake=1 early and clear scoped draft before paint (safe under React 19 Strict Mode)
  useLayoutEffect(() => {
    if (!isRetake || retakeHandledRef.current) {
      return;
    }
    retakeHandledRef.current = true;
    clearExamDraft(window.localStorage, draftStorageKey);
    pauseForResumeRef.current = false;

    const url = new URL(window.location.href);
    if (url.searchParams.has("retake")) {
      url.searchParams.delete("retake");
      window.history.replaceState(
        null,
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
  }, [isRetake, draftStorageKey]);

  // Hydrate user preferences and check saved draft from localStorage after mount (SSR-safe)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(EXAM_PREFS_STORAGE_KEY);
      if (raw) {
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
      }
    } catch {
      // Ignore corrupt localStorage preference payloads
    }

    if (isRetake) {
      if (!retakeHandledRef.current) {
        retakeHandledRef.current = true;
        clearExamDraft(window.localStorage, draftStorageKey);
        const url = new URL(window.location.href);
        if (url.searchParams.has("retake")) {
          url.searchParams.delete("retake");
          window.history.replaceState(
            null,
            "",
            `${url.pathname}${url.search}${url.hash}`,
          );
        }
      }
      pauseForResumeRef.current = false;
      setPendingResumeDraft(null);
      setDraftChecked(true);
      return;
    }

    const loadedDraft = loadExamDraft(
      window.localStorage,
      draftStorageKey,
      draftContext,
    );
    if (loadedDraft && hasMeaningfulDraftProgress(loadedDraft)) {
      pauseForResumeRef.current = true;
      remainingSecondsRef.current = loadedDraft.remainingSeconds;
      setRemainingSeconds(loadedDraft.remainingSeconds);
      setPendingResumeDraft(loadedDraft);
    } else {
      pauseForResumeRef.current = false;
    }
    setDraftChecked(true);
  }, [draftStorageKey, draftContext, isRetake]);

  // Anti-drift countdown timer anchored on Date.now() — pauses during Resume dialog / submission & auto-submits once at 00:00
  useEffect(() => {
    if (isTimerPaused || pauseForResumeRef.current) {
      return;
    }

    const endTimeMs = Date.now() + remainingSecondsRef.current * 1000;

    const syncRemaining = () => {
      const next = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000));
      remainingSecondsRef.current = next;
      setRemainingSeconds(next);

      if (
        next === 0 &&
        !autoSubmitTriggeredRef.current &&
        !submitLockRef.current
      ) {
        autoSubmitTriggeredRef.current = true;
        setSubmitConfirmOpen(false);
        setSubmitError(null);
        setIsSubmitted(true);
        setSubmitReason("expired");
        void submitAttemptToServerRef.current(
          "expired",
          initialDurationSeconds,
        );
      }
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
  }, [isTimerPaused, initialDurationSeconds]);

  // Auto-save active draft cleanly to localStorage once initial check completes
  useEffect(() => {
    if (
      !draftChecked ||
      pendingResumeDraft !== null ||
      isSubmitted ||
      isSubmitting
    ) {
      return;
    }

    const payload: ExamDraftPayload = {
      version: 1,
      testSlug: test.slug,
      scopeKey,
      configuredDurationSeconds: initialDurationSeconds,
      answers,
      flaggedQuestions: Array.from(flaggedQuestions).sort((a, b) => a - b),
      highlights,
      remainingSeconds,
      activePassageNumber,
      activeQuestionNumber,
      updatedAt: new Date().toISOString(),
    };

    if (hasMeaningfulDraftProgress(payload)) {
      saveExamDraft(window.localStorage, draftStorageKey, payload);
    } else {
      clearExamDraft(window.localStorage, draftStorageKey);
    }
  }, [
    draftChecked,
    pendingResumeDraft,
    isSubmitted,
    isSubmitting,
    test.slug,
    scopeKey,
    initialDurationSeconds,
    draftStorageKey,
    answers,
    flaggedQuestions,
    highlights,
    remainingSeconds,
    activePassageNumber,
    activeQuestionNumber,
  ]);

  // Restore scrollTop synchronously before paint on layout/passage/tab changes
  useLayoutEffect(() => {
    isRestoringScrollRef.current = true;
    const passageChanged = prevPassageRef.current !== activePassageNumber;
    prevPassageRef.current = activePassageNumber;

    const saved = scrollPositionsRef.current[activePassageNumber] ?? {
      passage: 0,
      questions: 0,
    };

    if (passageScrollRef.current) {
      passageScrollRef.current.scrollTop = saved.passage;
    }
    if (
      questionsScrollRef.current &&
      (passageChanged || pendingScrollQuestionRef.current === null)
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

  const handleAnswerChange = useCallback(
    (questionNumber: number, value: string) => {
      if (isSubmitted) return;
      setAnswers((prev) => ({
        ...prev,
        [questionNumber]: value,
      }));
    },
    [isSubmitted],
  );

  const handleToggleMcqMulti = useCallback(
    (group: SafeQuestionGroupDTO, optionKey: string) => {
      if (isSubmitted) return;
      setAnswers((prev) =>
        toggleMcqMultiSelection(group, prev, optionKey, isSubmitted),
      );
    },
    [isSubmitted],
  );

  const handleToggleFlag = useCallback(
    (questionNumber: number) => {
      if (isSubmitted) return;
      setFlaggedQuestions((prev) => {
        const next = new Set(prev);
        if (next.has(questionNumber)) {
          next.delete(questionNumber);
        } else {
          next.add(questionNumber);
        }
        return next;
      });
    },
    [isSubmitted],
  );

  const handleContinueDraft = useCallback(() => {
    if (!pendingResumeDraft) return;
    pauseForResumeRef.current = false;
    setAnswers(pendingResumeDraft.answers);
    setFlaggedQuestions(new Set(pendingResumeDraft.flaggedQuestions));
    setHighlights(pendingResumeDraft.highlights);
    highlightIdSeqRef.current = Math.max(
      highlightIdSeqRef.current,
      getMaxHighlightSequence(pendingResumeDraft.highlights),
    );
    remainingSecondsRef.current = pendingResumeDraft.remainingSeconds;
    setRemainingSeconds(pendingResumeDraft.remainingSeconds);
    setActivePassageNumber(pendingResumeDraft.activePassageNumber);
    setActiveQuestionNumber(pendingResumeDraft.activeQuestionNumber);
    setPendingResumeDraft(null);
  }, [pendingResumeDraft]);

  const handleRestartSession = useCallback(() => {
    pauseForResumeRef.current = false;
    submitLockRef.current = false;
    autoSubmitTriggeredRef.current = false;
    clearExamDraft(window.localStorage, draftStorageKey);
    scrollPositionsRef.current = {};
    pendingScrollQuestionRef.current = null;
    setPendingScrollQuestion(null);
    setAnswers({});
    setFlaggedQuestions(new Set());
    setHighlights([]);
    remainingSecondsRef.current = initialDurationSeconds;
    setRemainingSeconds(initialDurationSeconds);
    setActivePassageNumber(initialPassageNumber);
    setActiveQuestionNumber(initialQuestionNumber);
    setSubmitConfirmOpen(false);
    setIsSubmitting(false);
    setSubmitError(null);
    setExpiredError(null);
    setIsSubmitted(false);
    setSubmitReason(null);
    setPendingResumeDraft(null);

    if (passageScrollRef.current) {
      passageScrollRef.current.scrollTop = 0;
    }
    if (questionsScrollRef.current) {
      questionsScrollRef.current.scrollTop = 0;
    }
  }, [
    draftStorageKey,
    initialDurationSeconds,
    initialPassageNumber,
    initialQuestionNumber,
  ]);

  const handleConfirmManualSubmit = useCallback(() => {
    const timeSpentSeconds = Math.max(
      0,
      initialDurationSeconds - remainingSecondsRef.current,
    );
    void submitAttemptToServer("manual", timeSpentSeconds);
  }, [initialDurationSeconds, submitAttemptToServer]);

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

  const timerSeverity = getTimerSeverity(remainingSeconds, initialDurationSeconds);
  const formattedTime = formatCountdown(remainingSeconds, showSeconds);
  const popoverDismissKey = `${isDesktop}-${activePassage.passageNumber}-${mobileTab}`;
  const activeWarningBanners = [
    warning && !warningDismissed
      ? {
          key: "passage",
          testId: "passage-warning-banner",
          message: warning,
          onDismiss: () => setWarningDismissed(true),
        }
      : null,
    durationWarning && !durationWarningDismissed
      ? {
          key: "duration",
          testId: "duration-warning-banner",
          message: durationWarning,
          onDismiss: () => setDurationWarningDismissed(true),
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div
      data-testid="exam-workspace"
      data-exam-theme={theme}
      data-hydrated={draftChecked ? "true" : "false"}
      data-submitted={isSubmitted ? "true" : "false"}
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
        configuredDurationMinutes={configuredDurationMinutes}
        isCustomDuration={isCustomDuration}
        showSeconds={showSeconds}
        onToggleShowSeconds={handleToggleShowSeconds}
        isSubmitted={isSubmitted}
        isSubmitting={isSubmitting}
        onOpenSubmitConfirm={() => {
          setSubmitError(null);
          setSubmitConfirmOpen(true);
        }}
      />

      {activeWarningBanners.map((banner) => (
        <div
          key={banner.key}
          role="status"
          aria-live="polite"
          data-testid={banner.testId}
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
            <p className="min-w-0 font-medium">{banner.message}</p>
          </div>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={banner.onDismiss}
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md hover:opacity-75 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}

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
                answers={answers}
                isSubmitted={isSubmitted}
                isReady={draftChecked}
                onAnswerChange={handleAnswerChange}
                onToggleMcqMulti={handleToggleMcqMulti}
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
                  answers={answers}
                  isSubmitted={isSubmitted}
                  isReady={draftChecked}
                  onAnswerChange={handleAnswerChange}
                  onToggleMcqMulti={handleToggleMcqMulti}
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
        answers={answers}
        onJumpToQuestion={handleJumpToQuestion}
        themeTokens={themeTokens}
      />

      {pendingResumeDraft ? (
        <ResumeDraftDialog
          draft={pendingResumeDraft}
          totalQuestions={submissionSummary.totalQuestions}
          themeTokens={themeTokens}
          onContinue={handleContinueDraft}
          onRestart={handleRestartSession}
        />
      ) : null}

      {submitConfirmOpen && submitReason !== "expired" ? (
        <SubmitConfirmDialog
          open={true}
          isSubmitting={isSubmitting}
          submitError={submitError}
          summary={submissionSummary}
          formattedRemainingTime={formattedTime}
          themeTokens={themeTokens}
          onCancel={() => {
            if (!isSubmitting) {
              setSubmitError(null);
              setSubmitConfirmOpen(false);
            }
          }}
          onConfirm={handleConfirmManualSubmit}
        />
      ) : null}

      {isSubmitted && submitReason === "expired" ? (
        <TimerExpiredDialog
          open={true}
          isSubmitting={isSubmitting}
          submitError={expiredError}
          summary={submissionSummary}
          themeTokens={themeTokens}
          onRetry={() => {
            void submitAttemptToServer("expired", initialDurationSeconds);
          }}
        />
      ) : null}
    </div>
  );
}