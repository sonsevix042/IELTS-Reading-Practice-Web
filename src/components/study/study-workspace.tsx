"use client";

import {
  AlertTriangle,
  BookOpen,
  BookOpenText,
  CheckCircle2,
  GripVertical,
  HelpCircle,
  Info,
  MapPin,
  X,
  XCircle,
} from "lucide-react";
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
  isQuestionAnswered,
  toggleMcqMultiSelection,
} from "@/lib/exam-questions";
import {
  EXAM_THEME_CONFIG,
  isValidExamFontSize,
  isValidExamTheme,
  type ExamFontSize,
  type ExamTheme,
  type ExamThemeTokens,
} from "@/lib/exam-theme";
import {
  addOrUpdateHighlight,
  changeHighlightColor,
  removeHighlight,
  type HighlightColor,
  type TextHighlight,
} from "@/lib/highlight-engine";
import {
  QUESTION_TYPE_META,
  type QuestionGradingStatus,
  type SafePassageDTO,
  type SafeQuestionDTO,
  type SafeQuestionGroupDTO,
  type StudyGradeRequestDTO,
  type StudyGradeResponseDTO,
  type StudyGradedQuestionDTO,
  type StudyHighlightItem,
  type StudySessionDTO,
  type StudyUnitDTO,
  type StudyUnitGradeDTO,
} from "@/lib/ielts-types";
import {
  clearStudySessionDraft,
  getStudySessionStorageKey,
  hasMeaningfulStudyDraftProgress,
  loadStudySessionDraft,
  saveStudySessionDraft,
  type StudySessionStoredState,
} from "@/lib/study-draft";
import { cn } from "@/lib/utils";
import { QuestionsPane } from "../practice/questions-pane";
import { StudyPalette } from "./study-palette";
import { StudyPassagePane } from "./study-passage-pane";
import { StudyTopbar } from "./study-topbar";

const EXAM_PREFS_STORAGE_KEY = "ielts-studio-exam-prefs-v1";

type StudyMobileTab = "passage" | "questions";
type StudyResultFilter = "ALL" | "INCORRECT" | "UNANSWERED" | "FLAGGED";

interface StudyWorkspaceProps {
  session: StudySessionDTO;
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

function readStoredStudyPrefs(): { fontSize: ExamFontSize; theme: ExamTheme } {
  try {
    const raw = window.localStorage.getItem(EXAM_PREFS_STORAGE_KEY);
    if (!raw) return { fontSize: "M", theme: "light" };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      fontSize: isValidExamFontSize(parsed.fontSize) ? parsed.fontSize : "M",
      theme: isValidExamTheme(parsed.theme) ? parsed.theme : "light",
    };
  } catch {
    return { fontSize: "M", theme: "light" };
  }
}

function persistStudyPrefs(fontSize: ExamFontSize, theme: ExamTheme): void {
  try {
    const raw = window.localStorage.getItem(EXAM_PREFS_STORAGE_KEY);
    const existing = raw ? (JSON.parse(raw) as unknown) : {};
    const merged =
      existing && typeof existing === "object" && !Array.isArray(existing)
        ? { ...(existing as Record<string, unknown>), fontSize, theme }
        : { fontSize, theme };
    window.localStorage.setItem(EXAM_PREFS_STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage restrictions
  }
}

function getFirstQuestionNumber(unit: StudyUnitDTO): number {
  let min = Number.POSITIVE_INFINITY;
  for (const g of unit.questionGroups) {
    for (const q of g.questions) {
      if (q.questionNumber < min) min = q.questionNumber;
    }
  }
  return Number.isFinite(min) ? min : unit.startQuestion || 1;
}

function buildInitialActiveQuestionMap(
  units: readonly StudyUnitDTO[],
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const unit of units) {
    map[unit.unitId] = getFirstQuestionNumber(unit);
  }
  return map;
}

function toLocalTextHighlights(
  items: readonly StudyHighlightItem[],
): TextHighlight[] {
  return items.map((item) => ({
    ...item,
    passageNumber: 1,
  }));
}

function fromLocalTextHighlights(
  items: readonly TextHighlight[],
): StudyHighlightItem[] {
  return items.map((item) => ({
    id: item.id,
    paragraphIndex: item.paragraphIndex,
    startOffset: item.startOffset,
    endOffset: item.endOffset,
    color: item.color,
  }));
}

function matchesStudyResultFilter(
  q: StudyGradedQuestionDTO,
  filter: StudyResultFilter,
): boolean {
  if (filter === "INCORRECT") return q.status === "INCORRECT";
  if (filter === "UNANSWERED") return q.status === "UNANSWERED";
  if (filter === "FLAGGED") return q.isFlagged;
  return true;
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
  q: StudyGradedQuestionDTO,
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

export function StudyWorkspace({ session }: StudyWorkspaceProps) {
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getDesktopServerSnapshot,
  );

  const storageKey = useMemo(
    () => getStudySessionStorageKey(session.mode, session.unitIds),
    [session.mode, session.unitIds],
  );

  const [fontSize, setFontSize] = useState<ExamFontSize>("M");
  const [theme, setTheme] = useState<ExamTheme>("light");
  const [showTimer, setShowTimer] = useState<boolean>(true);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const [activeUnitId, setActiveUnitId] = useState<string>(
    () => session.units[0]?.unitId ?? "",
  );
  const [activeQuestionByUnit, setActiveQuestionByUnit] = useState<
    Record<string, number>
  >(() => buildInitialActiveQuestionMap(session.units));
  const [answersByUnit, setAnswersByUnit] = useState<
    Record<string, Record<number, string>>
  >({});
  const [flaggedByUnit, setFlaggedByUnit] = useState<Record<string, number[]>>(
    {},
  );
  const [highlightsByUnit, setHighlightsByUnit] = useState<
    Record<string, StudyHighlightItem[]>
  >({});
  const [gradesByUnit, setGradesByUnit] = useState<
    Record<string, StudyUnitGradeDTO>
  >({});

  const [mobileTab, setMobileTab] = useState<StudyMobileTab>("passage");
  const [resultFilter, setResultFilter] = useState<StudyResultFilter>("ALL");
  const [draftHydrated, setDraftHydrated] = useState<boolean>(false);
  const [isChecking, setIsChecking] = useState<boolean>(false);
  const [gradeError, setGradeError] = useState<string | null>(null);

  const [activeEvidenceQuestionNumber, setActiveEvidenceQuestionNumber] =
    useState<number | null>(null);
  const [flashEvidenceQuestionNumber, setFlashEvidenceQuestionNumber] =
    useState<number | null>(null);
  const [flashQuestionNumber, setFlashQuestionNumber] = useState<number | null>(
    null,
  );

  const [pendingEvidenceScroll, setPendingEvidenceScroll] = useState<{
    unitId: string;
    questionNumber: number;
    nonce: number;
  } | null>(null);
  const [pendingQuestionScroll, setPendingQuestionScroll] = useState<{
    unitId: string;
    questionNumber: number;
    nonce: number;
  } | null>(null);

  const passageScrollRef = useRef<HTMLDivElement | null>(null);
  const questionsScrollRef = useRef<HTMLDivElement | null>(null);
  const passageScrollPositionsRef = useRef<Record<string, number>>({});
  const questionsScrollPositionsRef = useRef<Record<string, number>>({});
  const isRestoringScrollRef = useRef(false);
  const pendingEvidenceScrollRef = useRef<{
    unitId: string;
    questionNumber: number;
    nonce: number;
  } | null>(null);
  const pendingQuestionScrollRef = useRef<{
    unitId: string;
    questionNumber: number;
    nonce: number;
  } | null>(null);
  const scrollNonceRef = useRef(0);
  const highlightIdSeqRef = useRef(0);
  const checkLockRef = useRef(false);
  const evidenceFlashTimerRef = useRef<number | null>(null);
  const questionFlashTimerRef = useRef<number | null>(null);

  const activeUnitIndex = Math.max(
    0,
    session.units.findIndex((u) => u.unitId === activeUnitId),
  );
  const activeUnit = session.units[activeUnitIndex] ?? session.units[0];
  const themeTokens = EXAM_THEME_CONFIG[theme];

  // Hydrate visual prefs + silent auto-restore draft from localStorage
  useEffect(() => {
    const storedPrefs = readStoredStudyPrefs();
    setFontSize(storedPrefs.fontSize);
    setTheme(storedPrefs.theme);

    const restored = loadStudySessionDraft(
      window.localStorage,
      storageKey,
      session,
    );
    if (restored && hasMeaningfulStudyDraftProgress(restored)) {
      setAnswersByUnit(restored.answersByUnit);
      setFlaggedByUnit(restored.flaggedByUnit);
      setHighlightsByUnit(restored.highlightsByUnit);
      setGradesByUnit(restored.gradesByUnit);
      setElapsedSeconds(restored.elapsedSeconds);
      setActiveUnitId(restored.activeUnitId);
      setActiveQuestionByUnit(restored.activeQuestionByUnit);
    }
    setDraftHydrated(true);
  }, [session, storageKey]);

  // Count-up timer: tăng đều 1s, không bao giờ tự thu bài hay đổi sang cảnh báo đỏ
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, []);

  // Cleanup flash timers on unmount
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

  // Auto-save draft when meaningful progress exists
  useEffect(() => {
    if (!draftHydrated) return;
    const snapshot: StudySessionStoredState = {
      version: 1,
      mode: session.mode,
      unitIds: [...session.unitIds],
      answersByUnit,
      flaggedByUnit,
      highlightsByUnit,
      elapsedSeconds,
      activeUnitId,
      activeQuestionByUnit,
      gradesByUnit,
      updatedAt: new Date().toISOString(),
    };

    if (hasMeaningfulStudyDraftProgress(snapshot)) {
      saveStudySessionDraft(window.localStorage, storageKey, snapshot);
    } else {
      clearStudySessionDraft(window.localStorage, storageKey);
    }
  }, [
    draftHydrated,
    session.mode,
    session.unitIds,
    storageKey,
    answersByUnit,
    flaggedByUnit,
    highlightsByUnit,
    elapsedSeconds,
    activeUnitId,
    activeQuestionByUnit,
    gradesByUnit,
  ]);

  const activeUnitGrade = activeUnit
    ? (gradesByUnit[activeUnit.unitId] ?? null)
    : null;
  const activeUnitAnswers = activeUnit
    ? (answersByUnit[activeUnit.unitId] ?? {})
    : {};
  const activeUnitFlaggedSet = useMemo(
    () => new Set<number>(activeUnit ? (flaggedByUnit[activeUnit.unitId] ?? []) : []),
    [activeUnit, flaggedByUnit],
  );
  const activeUnitHighlights = useMemo(
    () => (activeUnit ? (highlightsByUnit[activeUnit.unitId] ?? []) : []),
    [activeUnit, highlightsByUnit],
  );
  const activeQuestionNumber = activeUnit
    ? (activeQuestionByUnit[activeUnit.unitId] ??
      getFirstQuestionNumber(activeUnit))
    : 1;

  const activeGradedQuestionByNum = useMemo(() => {
    const map = new Map<number, StudyGradedQuestionDTO>();
    if (!activeUnitGrade) return map;
    for (const q of activeUnitGrade.questions) {
      map.set(q.questionNumber, q);
    }
    return map;
  }, [activeUnitGrade]);

  const checkedUnitsCount = Object.keys(gradesByUnit).length;
  const uncheckedUnitsCount = Math.max(
    0,
    session.units.length - checkedUnitsCount,
  );

  const sessionScoreSummary = useMemo(() => {
    let score = 0;
    let total = 0;
    for (const unit of session.units) {
      const g = gradesByUnit[unit.unitId];
      if (g) {
        score += g.score;
        total += g.totalQuestions;
      }
    }
    const accuracyPercent =
      total > 0 ? Math.round((score / total) * 1000) / 10 : 0;
    return { score, total, accuracyPercent };
  }, [session.units, gradesByUnit]);

  const activePassageForQuestions = useMemo<SafePassageDTO>(() => {
    return {
      id: activeUnit.passageId,
      passageNumber: activeUnit.passageNumber,
      title: activeUnit.passageTitle,
      subtitle: activeUnit.passageSubtitle,
      paragraphs: activeUnit.paragraphs.map((p) => ({
        label: p.label,
        content: p.content,
      })),
      questionGroups: activeUnit.questionGroups,
    };
  }, [activeUnit]);

  const visibleQuestionNumbers = useMemo<ReadonlySet<number> | undefined>(() => {
    if (!activeUnitGrade || resultFilter === "ALL") {
      return undefined;
    }
    const set = new Set<number>();
    for (const q of activeUnitGrade.questions) {
      if (matchesStudyResultFilter(q, resultFilter)) {
        set.add(q.questionNumber);
      }
    }
    return set;
  }, [activeUnitGrade, resultFilter]);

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
    setFlashQuestionNumber(questionNumber);
    questionFlashTimerRef.current = window.setTimeout(() => {
      setFlashQuestionNumber(null);
      questionFlashTimerRef.current = null;
    }, 1500);
  }, []);

  const flushCurrentScrollPositions = useCallback(() => {
    if (!activeUnit) return;
    if ((isDesktop || mobileTab === "passage") && passageScrollRef.current) {
      passageScrollPositionsRef.current[activeUnit.unitId] =
        passageScrollRef.current.scrollTop;
    }
    if (
      (isDesktop || mobileTab === "questions") &&
      questionsScrollRef.current
    ) {
      questionsScrollPositionsRef.current[activeUnit.unitId] =
        questionsScrollRef.current.scrollTop;
    }
  }, [activeUnit, isDesktop, mobileTab]);

  // Bảo toàn vị trí cuộn thủ công theo activeUnit.unitId khi chuyển Unit / chuyển tab Mobile
  useLayoutEffect(() => {
    if (!activeUnit) return;
    isRestoringScrollRef.current = true;

    if (
      passageScrollRef.current &&
      pendingEvidenceScrollRef.current === null
    ) {
      passageScrollRef.current.scrollTop =
        passageScrollPositionsRef.current[activeUnit.unitId] ?? 0;
    }
    if (
      questionsScrollRef.current &&
      pendingQuestionScrollRef.current === null
    ) {
      questionsScrollRef.current.scrollTop =
        questionsScrollPositionsRef.current[activeUnit.unitId] ?? 0;
    }

    const frameId = requestAnimationFrame(() => {
      isRestoringScrollRef.current = false;
    });
    return () => cancelAnimationFrame(frameId);
  }, [isDesktop, activeUnit, mobileTab]);

  // Tự cuộn chiều thuận tới dẫn chứng sau khi DOM Unit / Mobile Tab đích đã render
  useEffect(() => {
    if (!pendingEvidenceScroll || !activeUnit) return;
    if (pendingEvidenceScroll.unitId !== activeUnit.unitId) return;
    if (!isDesktop && mobileTab !== "passage") return;

    const qNum = pendingEvidenceScroll.questionNumber;
    const gq = activeGradedQuestionByNum.get(qNum);
    const loc = gq?.locatedEvidence;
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
            `[data-display-paragraph-index="${loc.paragraphIndex}"]`,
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
    activeUnit,
    mobileTab,
    isDesktop,
    activeGradedQuestionByNum,
  ]);

  // Tự cuộn chiều ngược tới #question-N sau khi DOM Unit / Mobile Tab / resultFilter đã cập nhật
  useEffect(() => {
    if (!pendingQuestionScroll || !activeUnit) return;
    if (pendingQuestionScroll.unitId !== activeUnit.unitId) return;
    if (!isDesktop && mobileTab !== "questions") return;

    const targetEl = document.getElementById(
      `question-${pendingQuestionScroll.questionNumber}`,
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
  }, [
    pendingQuestionScroll,
    activeUnit,
    resultFilter,
    mobileTab,
    isDesktop,
  ]);

  const handlePassageScrollChange = useCallback(
    (unitId: string, scrollTop: number) => {
      if (isRestoringScrollRef.current) return;
      if (!isDesktop && mobileTab !== "passage") return;
      passageScrollPositionsRef.current[unitId] = scrollTop;
    },
    [isDesktop, mobileTab],
  );

  const handleQuestionsScrollChange = useCallback(
    (_passageNumber: number, scrollTop: number) => {
      if (!activeUnit) return;
      if (isRestoringScrollRef.current) return;
      if (!isDesktop && mobileTab !== "questions") return;
      questionsScrollPositionsRef.current[activeUnit.unitId] = scrollTop;
    },
    [activeUnit, isDesktop, mobileTab],
  );

  const handleFontSizeChange = (nextSize: ExamFontSize) => {
    setFontSize(nextSize);
    persistStudyPrefs(nextSize, theme);
  };

  const handleThemeChange = (nextTheme: ExamTheme) => {
    setTheme(nextTheme);
    persistStudyPrefs(fontSize, nextTheme);
  };

  const handleSelectUnit = (unitId: string) => {
    if (unitId === activeUnit?.unitId) return;
    flushCurrentScrollPositions();
    pendingEvidenceScrollRef.current = null;
    setPendingEvidenceScroll(null);
    pendingQuestionScrollRef.current = null;
    setPendingQuestionScroll(null);
    setActiveEvidenceQuestionNumber(null);
    setResultFilter("ALL");
    setActiveUnitId(unitId);
  };

  const handleSelectMobileTab = (nextTab: StudyMobileTab) => {
    if (nextTab === mobileTab) return;
    flushCurrentScrollPositions();
    setMobileTab(nextTab);
  };

  const handleSelectQuestion = useCallback(
    (questionNumber: number) => {
      if (!activeUnit) return;
      setActiveQuestionByUnit((prev) => ({
        ...prev,
        [activeUnit.unitId]: questionNumber,
      }));
    },
    [activeUnit],
  );

  const handleAnswerChange = useCallback(
    (questionNumber: number, value: string) => {
      if (!activeUnit) return;
      if (gradesByUnit[activeUnit.unitId]) return;
      const unitId = activeUnit.unitId;
      setAnswersByUnit((prev) => {
        const currentUnit = { ...(prev[unitId] ?? {}) };
        if (value === "") {
          delete currentUnit[questionNumber];
        } else {
          currentUnit[questionNumber] = value;
        }
        return {
          ...prev,
          [unitId]: currentUnit,
        };
      });
    },
    [activeUnit, gradesByUnit],
  );

  const handleToggleMcqMulti = useCallback(
    (group: SafeQuestionGroupDTO, optionKey: string) => {
      if (!activeUnit) return;
      if (gradesByUnit[activeUnit.unitId]) return;
      const unitId = activeUnit.unitId;
      setAnswersByUnit((prev) => {
        const currentUnit = prev[unitId] ?? {};
        const updatedUnit = toggleMcqMultiSelection(
          group,
          currentUnit,
          optionKey,
          false,
        );
        return {
          ...prev,
          [unitId]: updatedUnit,
        };
      });
    },
    [activeUnit, gradesByUnit],
  );

  const handleToggleFlag = useCallback(
    (questionNumber: number) => {
      if (!activeUnit) return;
      if (gradesByUnit[activeUnit.unitId]) return;
      const unitId = activeUnit.unitId;
      setFlaggedByUnit((prev) => {
        const current = new Set<number>(prev[unitId] ?? []);
        if (current.has(questionNumber)) {
          current.delete(questionNumber);
        } else {
          current.add(questionNumber);
        }
        return {
          ...prev,
          [unitId]: Array.from(current).sort((a, b) => a - b),
        };
      });
    },
    [activeUnit, gradesByUnit],
  );

  const handleAddHighlights = useCallback(
    (slices: ParagraphSelectionSlice[], color: HighlightColor) => {
      if (!activeUnit || slices.length === 0) return;
      const unitId = activeUnit.unitId;
      setHighlightsByUnit((prev) => {
        let localList = toLocalTextHighlights(prev[unitId] ?? []);
        for (const slice of slices) {
          highlightIdSeqRef.current += 1;
          localList = addOrUpdateHighlight(localList, {
            id: `shl-${Date.now().toString(36)}-${highlightIdSeqRef.current}`,
            passageNumber: 1,
            paragraphIndex: slice.paragraphIndex,
            startOffset: slice.startOffset,
            endOffset: slice.endOffset,
            color,
          });
        }
        return {
          ...prev,
          [unitId]: fromLocalTextHighlights(localList),
        };
      });
    },
    [activeUnit],
  );

  const handleChangeHighlightColor = useCallback(
    (highlightId: string, color: HighlightColor) => {
      if (!activeUnit) return;
      const unitId = activeUnit.unitId;
      setHighlightsByUnit((prev) => {
        const updated = changeHighlightColor(
          toLocalTextHighlights(prev[unitId] ?? []),
          highlightId,
          color,
        );
        return {
          ...prev,
          [unitId]: fromLocalTextHighlights(updated),
        };
      });
    },
    [activeUnit],
  );

  const handleRemoveHighlight = useCallback(
    (highlightId: string) => {
      if (!activeUnit) return;
      const unitId = activeUnit.unitId;
      setHighlightsByUnit((prev) => {
        const updated = removeHighlight(
          toLocalTextHighlights(prev[unitId] ?? []),
          highlightId,
        );
        return {
          ...prev,
          [unitId]: fromLocalTextHighlights(updated),
        };
      });
    },
    [activeUnit],
  );

  const handleClearUnitHighlights = useCallback(() => {
    if (!activeUnit) return;
    const unitId = activeUnit.unitId;
    setHighlightsByUnit((prev) => {
      const next = { ...prev };
      delete next[unitId];
      return next;
    });
  }, [activeUnit]);

  const handleLocateEvidence = useCallback(
    (unitId: string, questionNumber: number) => {
      flushCurrentScrollPositions();
      scrollNonceRef.current += 1;
      const req = {
        unitId,
        questionNumber,
        nonce: scrollNonceRef.current,
      };
      pendingEvidenceScrollRef.current = req;
      setPendingEvidenceScroll(req);
      setActiveEvidenceQuestionNumber(questionNumber);
      triggerEvidenceFlash(questionNumber);

      if (unitId !== activeUnit?.unitId) {
        setResultFilter("ALL");
        setActiveUnitId(unitId);
      }
      if (!isDesktop && mobileTab !== "passage") {
        setMobileTab("passage");
      }
    },
    [
      activeUnit?.unitId,
      flushCurrentScrollPositions,
      isDesktop,
      mobileTab,
      triggerEvidenceFlash,
    ],
  );

  const handleJumpToUnitQuestion = useCallback(
    (unitId: string, questionNumber: number) => {
      flushCurrentScrollPositions();

      if (unitId !== activeUnit?.unitId) {
        setResultFilter("ALL");
        setActiveEvidenceQuestionNumber(null);
        setActiveUnitId(unitId);
      } else if (resultFilter !== "ALL") {
        const targetGraded = activeGradedQuestionByNum.get(questionNumber);
        if (
          !targetGraded ||
          !matchesStudyResultFilter(targetGraded, resultFilter)
        ) {
          setResultFilter("ALL");
        }
      }

      setActiveQuestionByUnit((prev) => ({
        ...prev,
        [unitId]: questionNumber,
      }));

      if (!isDesktop && mobileTab !== "questions") {
        setMobileTab("questions");
      }

      scrollNonceRef.current += 1;
      const req = {
        unitId,
        questionNumber,
        nonce: scrollNonceRef.current,
      };
      pendingQuestionScrollRef.current = req;
      setPendingQuestionScroll(req);
      triggerQuestionFlash(questionNumber);
    },
    [
      activeGradedQuestionByNum,
      activeUnit?.unitId,
      flushCurrentScrollPositions,
      isDesktop,
      mobileTab,
      resultFilter,
      triggerQuestionFlash,
    ],
  );

  const handleClickEvidenceBadge = useCallback(
    (questionNumber: number) => {
      if (!activeUnit) return;
      setActiveEvidenceQuestionNumber(questionNumber);
      handleJumpToUnitQuestion(activeUnit.unitId, questionNumber);
    },
    [activeUnit, handleJumpToUnitQuestion],
  );

  const handleClickEvidenceSegment = useCallback(
    (questionNumbers: number[]) => {
      if (!activeUnit || questionNumbers.length === 0) return;
      const target =
        activeEvidenceQuestionNumber !== null &&
        questionNumbers.includes(activeEvidenceQuestionNumber)
          ? activeEvidenceQuestionNumber
          : questionNumbers[0];
      setActiveEvidenceQuestionNumber(target);
      handleJumpToUnitQuestion(activeUnit.unitId, target);
    },
    [activeEvidenceQuestionNumber, activeUnit, handleJumpToUnitQuestion],
  );

  const executeGradeUnits = useCallback(
    async (targetUnitIds: string[]) => {
      if (checkLockRef.current || targetUnitIds.length === 0) return;
      checkLockRef.current = true;
      setIsChecking(true);
      setGradeError(null);

      try {
        const payloadAnswers: Record<string, Record<string, string>> = {};
        const payloadFlagged: Record<string, number[]> = {};
        const payloadHighlights: Record<string, StudyHighlightItem[]> = {};

        for (const unitId of targetUnitIds) {
          const rawAns = answersByUnit[unitId] ?? {};
          const stringKeyed: Record<string, string> = {};
          for (const [qNumStr, val] of Object.entries(rawAns)) {
            if (typeof val === "string") {
              stringKeyed[qNumStr] = val;
            }
          }
          payloadAnswers[unitId] = stringKeyed;
          if (flaggedByUnit[unitId] && flaggedByUnit[unitId].length > 0) {
            payloadFlagged[unitId] = flaggedByUnit[unitId];
          }
          if (highlightsByUnit[unitId] && highlightsByUnit[unitId].length > 0) {
            payloadHighlights[unitId] = highlightsByUnit[unitId];
          }
        }

        const requestBody: StudyGradeRequestDTO = {
          mode: session.mode,
          unitIds: targetUnitIds,
          answersByUnit: payloadAnswers,
          flaggedByUnit: payloadFlagged,
          highlightsByUnit: payloadHighlights,
        };

        const response = await fetch("/api/study/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
        });

        let body: unknown = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }

        if (!response.ok || !body || typeof body !== "object") {
          const message =
            body &&
            typeof body === "object" &&
            "error" in body &&
            typeof (body as { error: unknown }).error === "string"
              ? (body as { error: string }).error
              : "Không thể kiểm tra đáp án lúc này. Bài làm của bạn vẫn được giữ nguyên.";
          setGradeError(message);
          return;
        }

        const data = body as StudyGradeResponseDTO;
        setGradesByUnit((prev) => {
          const next = { ...prev };
          for (const unitGrade of data.units) {
            next[unitGrade.unitId] = unitGrade;
          }
          return next;
        });

        setHighlightsByUnit((prev) => {
          const next = { ...prev };
          for (const unitGrade of data.units) {
            if (unitGrade.sanitizedHighlights.length > 0) {
              next[unitGrade.unitId] = unitGrade.sanitizedHighlights;
            } else {
              delete next[unitGrade.unitId];
            }
          }
          return next;
        });

        setResultFilter("ALL");
      } catch {
        setGradeError(
          "Kết nối máy chủ bị gián đoạn khi kiểm tra đáp án. Bài làm của bạn vẫn được giữ nguyên, hãy thử lại.",
        );
      } finally {
        checkLockRef.current = false;
        setIsChecking(false);
      }
    },
    [answersByUnit, flaggedByUnit, highlightsByUnit, session.mode],
  );

  const handleCheckActiveUnit = useCallback(() => {
    if (!activeUnit || gradesByUnit[activeUnit.unitId]) return;
    void executeGradeUnits([activeUnit.unitId]);
  }, [activeUnit, executeGradeUnits, gradesByUnit]);

  const handleCheckAllUnits = useCallback(() => {
    const uncheckedIds = session.units
      .map((u) => u.unitId)
      .filter((id) => !gradesByUnit[id]);
    if (uncheckedIds.length === 0) return;
    void executeGradeUnits(uncheckedIds);
  }, [executeGradeUnits, gradesByUnit, session.units]);

  // Làm lại phần hiện tại: xóa điểm/đáp án/cờ của phần này, GIỮ NGUYÊN highlight cá nhân
  const handleResetActiveUnit = useCallback(() => {
    if (!activeUnit) return;
    const unitId = activeUnit.unitId;
    setGradesByUnit((prev) => {
      const next = { ...prev };
      delete next[unitId];
      return next;
    });
    setAnswersByUnit((prev) => {
      const next = { ...prev };
      delete next[unitId];
      return next;
    });
    setFlaggedByUnit((prev) => {
      const next = { ...prev };
      delete next[unitId];
      return next;
    });
    setActiveEvidenceQuestionNumber(null);
    setResultFilter("ALL");
    setGradeError(null);
  }, [activeUnit]);

  // Luyện lại phiên: xóa sạch toàn bộ đáp án, cờ, highlight, điểm, elapsedSeconds & nháp
  const handleResetSession = useCallback(() => {
    setGradesByUnit({});
    setAnswersByUnit({});
    setFlaggedByUnit({});
    setHighlightsByUnit({});
    setElapsedSeconds(0);
    setActiveEvidenceQuestionNumber(null);
    setResultFilter("ALL");
    setGradeError(null);
    setActiveQuestionByUnit(buildInitialActiveQuestionMap(session.units));
    passageScrollPositionsRef.current = {};
    questionsScrollPositionsRef.current = {};
    if (passageScrollRef.current) passageScrollRef.current.scrollTop = 0;
    if (questionsScrollRef.current) questionsScrollRef.current.scrollTop = 0;
    clearStudySessionDraft(window.localStorage, storageKey);
  }, [session.units, storageKey]);

  const renderQuestionFooter = useCallback(
    (q: SafeQuestionDTO, _group: SafeQuestionGroupDTO) => {
      if (!activeUnit || !activeUnitGrade) return null;
      const gq = activeGradedQuestionByNum.get(q.questionNumber);
      if (!gq) return null;

      const statusTone = getStatusStyles(gq.status, themeTokens);
      const isActiveEvidence = activeEvidenceQuestionNumber === q.questionNumber;
      const userDisplay = gq.isUnanswered
        ? null
        : resolveAnswerWithOptionText(gq.userAnswer, gq);

      const primaryAcceptedList =
        gq.groupAcceptedAnswers && gq.groupAcceptedAnswers.length > 0
          ? gq.groupAcceptedAnswers.map((key) =>
              resolveAnswerWithOptionText(key, gq),
            )
          : gq.acceptedAnswers.length > 0
            ? [resolveAnswerWithOptionText(gq.acceptedAnswers[0], gq)]
            : [];

      const extraVariants =
        gq.groupAcceptedAnswers === null && gq.acceptedAnswers.length > 1
          ? gq.acceptedAnswers.slice(1)
          : [];

      const rawParagraphLabel =
        gq.locatedEvidence.paragraphLabel ?? gq.evidenceParagraphLabel;
      const paragraphLabelDisplay = rawParagraphLabel
        ? /^Đoạn\s/i.test(rawParagraphLabel)
          ? rawParagraphLabel
          : `Đoạn ${rawParagraphLabel}`
        : null;

      return (
        <div
          className="space-y-2.5 text-xs sm:text-sm"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Status + Paragraph Reference Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                data-testid={`study-status-badge-${q.questionNumber}`}
                data-status={gq.status}
                style={{
                  backgroundColor: statusTone.bg,
                  borderColor: statusTone.border,
                  color: statusTone.ink,
                }}
                className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold"
              >
                {gq.status === "CORRECT" ? (
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : gq.status === "INCORRECT" ? (
                  <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{statusTone.label}</span>
              </span>

              {gq.exceededWordLimit && gq.wordLimit !== null ? (
                <span
                  style={{
                    backgroundColor: themeTokens.warningBg,
                    borderColor: themeTokens.warningBorder,
                    color: themeTokens.warningInk,
                  }}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums"
                >
                  <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>
                    Vượt giới hạn ({gq.wordCount}/{gq.wordLimit} từ)
                  </span>
                </span>
              ) : null}
            </div>

            {paragraphLabelDisplay ? (
              <span
                style={{
                  backgroundColor: themeTokens.evidence.bg,
                  borderColor: themeTokens.evidence.border,
                  color: themeTokens.evidence.ink,
                }}
                className="inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold"
              >
                {paragraphLabelDisplay}
              </span>
            ) : null}
          </div>

          {/* User Answer vs IELTS Accepted Answer */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div
              style={{
                backgroundColor: themeTokens.cardBg,
                borderColor: themeTokens.border,
              }}
              className="min-w-0 space-y-0.5 rounded-xl border p-2.5"
            >
              <p
                style={{ color: themeTokens.inkMuted }}
                className="text-[11px] font-semibold uppercase tracking-wide"
              >
                Đáp án của bạn
              </p>
              <p
                style={{
                  color: gq.isUnanswered ? themeTokens.inkMuted : statusTone.ink,
                }}
                className="min-w-0 text-xs font-semibold sm:text-sm [overflow-wrap:anywhere]"
              >
                {userDisplay ? userDisplay.formatted : "— (Bỏ trống)"}
              </p>
            </div>

            <div
              style={{
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.accentSoftBorder,
              }}
              className="min-w-0 space-y-0.5 rounded-xl border p-2.5"
            >
              <p
                style={{
                  color:
                    themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
                }}
                className="text-[11px] font-semibold uppercase tracking-wide"
              >
                Đáp án đúng chuẩn IELTS
              </p>
              <div className="min-w-0 space-y-0.5 text-xs sm:text-sm [overflow-wrap:anywhere]">
                {primaryAcceptedList.map((item, optIdx) => (
                  <p
                    key={`${q.questionNumber}-acc-${optIdx}`}
                    style={{ color: themeTokens.ink }}
                    className="font-semibold"
                  >
                    {item.formatted}
                  </p>
                ))}
                {gq.groupAcceptedAnswers !== null ? (
                  <p
                    style={{ color: themeTokens.inkMuted }}
                    className="text-[11px]"
                  >
                    Nhóm chọn nhiều đáp án (chấm độc lập không phụ thuộc thứ tự)
                  </p>
                ) : null}
                {extraVariants.length > 0 ? (
                  <p
                    style={{ color: themeTokens.inkMuted }}
                    className="text-[11px]"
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

          {/* Vietnamese Explanation */}
          <div
            data-testid={`study-explanation-${q.questionNumber}`}
            style={{
              backgroundColor: themeTokens.cardBg,
              borderColor: themeTokens.border,
            }}
            className="space-y-1.5 rounded-xl border p-3"
          >
            <p
              style={{ color: themeTokens.ink }}
              className="inline-flex items-center gap-1.5 text-xs font-bold"
            >
              <BookOpenText
                className="h-3.5 w-3.5 shrink-0"
                style={{
                  color:
                    themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
                }}
                aria-hidden="true"
              />
              <span>Giải thích chi tiết</span>
            </p>
            <p
              style={{ color: themeTokens.ink }}
              className="text-xs leading-relaxed sm:text-sm [overflow-wrap:anywhere]"
            >
              {gq.explanation}
            </p>

            {!gq.locatedEvidence.found ? (
              <p
                data-testid={`study-evidence-fallback-${q.questionNumber}`}
                style={{
                  backgroundColor: themeTokens.warningBg,
                  borderColor: themeTokens.warningBorder,
                  color: themeTokens.warningInk,
                }}
                className="flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Không khớp nguyên văn trích dẫn dẫn chứng trong văn bản trích
                  lọc; vui lòng đối chiếu trực tiếp tại Passage{" "}
                  {activeUnit.passageNumber}
                  {paragraphLabelDisplay
                    ? ` (${paragraphLabelDisplay})`
                    : ""}
                  .
                </span>
              </p>
            ) : null}
          </div>

          {/* Locate Evidence Button */}
          <div className="flex items-center justify-end">
            <button
              type="button"
              data-testid={`study-view-evidence-${q.questionNumber}`}
              onClick={() =>
                handleLocateEvidence(activeUnit.unitId, q.questionNumber)
              }
              style={
                isActiveEvidence
                  ? {
                      backgroundColor: themeTokens.evidence.activeBadgeBg,
                      borderColor: themeTokens.evidence.activeBadgeBg,
                      color: themeTokens.evidence.activeBadgeInk,
                    }
                  : {
                      backgroundColor: themeTokens.evidence.bg,
                      borderColor: themeTokens.evidence.border,
                      color: themeTokens.evidence.ink,
                    }
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-bold cursor-pointer motion-safe:transition-opacity hover:opacity-90"
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                {isActiveEvidence ? "Đang xem dẫn chứng" : "Xem dẫn chứng"}
              </span>
            </button>
          </div>
        </div>
      );
    },
    [
      activeEvidenceQuestionNumber,
      activeGradedQuestionByNum,
      activeUnit,
      activeUnitGrade,
      handleLocateEvidence,
      themeTokens,
    ],
  );

  if (!activeUnit) {
    return null;
  }

  const activeUnitHeaderTitle =
    activeUnit.unitType === "group" && activeUnit.questionGroups[0]
      ? `Phần ${activeUnitIndex + 1}: ${QUESTION_TYPE_META[activeUnit.questionGroups[0].questionType].shortLabel} (Câu ${activeUnit.startQuestion}–${activeUnit.endQuestion})`
      : `Phần ${activeUnitIndex + 1}: Passage ${activeUnit.passageNumber} (Câu ${activeUnit.startQuestion}–${activeUnit.endQuestion})`;

  const topBannerSlot =
    activeUnitGrade || checkedUnitsCount > 0 ? (
      <div
        style={{
          backgroundColor: themeTokens.cardBg,
          borderColor: themeTokens.border,
        }}
        className="space-y-3 rounded-xl border p-3.5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {activeUnitGrade ? (
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="study-unit-score"
                style={{
                  backgroundColor: themeTokens.answeredBg,
                  borderColor: themeTokens.answeredBorder,
                  color: themeTokens.answeredInk,
                }}
                className="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums"
              >
                Phần {activeUnitIndex + 1}: {activeUnitGrade.score}/
                {activeUnitGrade.totalQuestions} đúng (
                {activeUnitGrade.accuracyPercent}%)
              </span>
              <span
                style={{ color: themeTokens.inkMuted }}
                className="text-xs font-medium tabular-nums"
              >
                {activeUnitGrade.correctCount} Đúng ·{" "}
                {activeUnitGrade.incorrectCount} Sai ·{" "}
                {activeUnitGrade.unansweredCount} Bỏ trống
              </span>
            </div>
          ) : (
            <span
              style={{ color: themeTokens.inkMuted }}
              className="text-xs font-medium"
            >
              Phần {activeUnitIndex + 1} chưa kiểm tra — bạn vẫn có thể nhập đáp
              án bình thường.
            </span>
          )}

          {checkedUnitsCount > 0 ? (
            <span
              data-testid="study-session-score"
              style={{
                backgroundColor: themeTokens.accentSoftBg,
                borderColor: themeTokens.accentSoftBorder,
                color:
                  themeTokens.id === "dark" ? "#7ADFD6" : themeTokens.accent,
              }}
              className="inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums"
            >
              Tổng phiên: {sessionScoreSummary.score}/
              {sessionScoreSummary.total} ({sessionScoreSummary.accuracyPercent}
              %) · {checkedUnitsCount}/{session.units.length} phần
            </span>
          ) : null}
        </div>

        {activeUnitGrade ? (
          <div
            role="group"
            aria-label="Lọc kết quả phần hiện tại"
            className="flex flex-wrap items-center gap-1.5 border-t pt-2.5"
            style={{ borderColor: themeTokens.border }}
          >
            {(
              [
                {
                  key: "ALL",
                  testId: "study-filter-all",
                  label: "Tất cả",
                  count: activeUnitGrade.totalQuestions,
                },
                {
                  key: "INCORRECT",
                  testId: "study-filter-incorrect",
                  label: "Chỉ câu sai",
                  count: activeUnitGrade.incorrectCount,
                },
                {
                  key: "UNANSWERED",
                  testId: "study-filter-unanswered",
                  label: "Bỏ trống",
                  count: activeUnitGrade.unansweredCount,
                },
                {
                  key: "FLAGGED",
                  testId: "study-filter-flagged",
                  label: "Gắn cờ",
                  count: activeUnitGrade.flaggedCount,
                },
              ] as const
            ).map((opt) => {
              const active = resultFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  data-testid={opt.testId}
                  aria-pressed={active}
                  onClick={() => setResultFilter(opt.key)}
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
                  className="inline-flex h-7 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 cursor-pointer tabular-nums"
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
                    className="rounded px-1 text-[10px] font-bold"
                  >
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    ) : null;

  const emptyFilterSlot = (
    <div
      data-testid="study-filter-empty"
      style={{
        backgroundColor: themeTokens.cardBg,
        borderColor: themeTokens.border,
        color: themeTokens.ink,
      }}
      className="rounded-2xl border border-dashed px-5 py-9 text-center"
    >
      <p className="text-sm font-semibold">
        Không có câu hỏi nào khớp nhóm lọc này ở Phần {activeUnitIndex + 1}.
      </p>
      <p style={{ color: themeTokens.inkMuted }} className="mt-1 text-xs">
        Chuyển về &ldquo;Tất cả&rdquo; để xem đầy đủ câu hỏi, giải thích và dẫn
        chứng.
      </p>
      <button
        type="button"
        data-testid="study-filter-reset-all"
        onClick={() => setResultFilter("ALL")}
        style={{
          backgroundColor: themeTokens.accent,
          color: themeTokens.accentInk,
        }}
        className="mt-3.5 inline-flex h-8 items-center justify-center rounded-lg px-3.5 text-xs font-semibold cursor-pointer hover:opacity-90"
      >
        Xem tất cả câu hỏi
      </button>
    </div>
  );

  const popoverDismissKey = `${activeUnit.unitId}:${mobileTab}:${Boolean(activeUnitGrade)}`;

  const passagePaneNode = (
    <StudyPassagePane
      unit={activeUnit}
      unitIndex={activeUnitIndex}
      highlights={activeUnitHighlights}
      unitGrade={activeUnitGrade}
      activeEvidenceQuestionNumber={activeEvidenceQuestionNumber}
      flashEvidenceQuestionNumber={flashEvidenceQuestionNumber}
      onAddHighlights={handleAddHighlights}
      onChangeHighlightColor={handleChangeHighlightColor}
      onRemoveHighlight={handleRemoveHighlight}
      onClearUnitHighlights={handleClearUnitHighlights}
      onClickEvidenceBadge={handleClickEvidenceBadge}
      onClickEvidenceSegment={handleClickEvidenceSegment}
      fontSize={fontSize}
      themeTokens={themeTokens}
      scrollContainerRef={passageScrollRef}
      onScrollPositionChange={handlePassageScrollChange}
      popoverDismissKey={popoverDismissKey}
    />
  );

  const questionsPaneNode = (
    <QuestionsPane
      passage={activePassageForQuestions}
      activeQuestionNumber={activeQuestionNumber}
      flashQuestionNumber={flashQuestionNumber}
      flaggedQuestions={activeUnitFlaggedSet}
      answers={activeUnitAnswers}
      isSubmitted={Boolean(activeUnitGrade)}
      isReady={draftHydrated}
      onAnswerChange={handleAnswerChange}
      onToggleMcqMulti={handleToggleMcqMulti}
      onToggleFlag={handleToggleFlag}
      onSelectQuestion={handleSelectQuestion}
      themeTokens={themeTokens}
      fontSize={fontSize}
      scrollContainerRef={questionsScrollRef}
      onScrollPositionChange={handleQuestionsScrollChange}
      headerTitleOverride={activeUnitHeaderTitle}
      headerSubtitle={activeUnit.testTitle}
      topBannerSlot={topBannerSlot}
      scrollContainerTestId="study-questions-scroll-container"
      visibleQuestionNumbers={visibleQuestionNumbers}
      emptyFilterSlot={emptyFilterSlot}
      renderQuestionFooter={renderQuestionFooter}
      readOnlyHint='Phần này đã được kiểm tra đáp án và khóa nhập liệu. Bấm "Làm lại phần này" trên thanh đỉnh nếu muốn làm lại.'
    />
  );

  return (
    <div
      data-testid="study-workspace"
      data-study-theme={theme}
      data-study-font-size={fontSize}
      style={{
        backgroundColor: themeTokens.shellBg,
        color: themeTokens.ink,
        colorScheme: themeTokens.colorScheme,
      }}
      className="flex h-dvh flex-col overflow-hidden"
    >
      <StudyTopbar
        mode={session.mode}
        totalUnits={session.units.length}
        totalQuestions={session.totalQuestions}
        fontSize={fontSize}
        onFontSizeChange={handleFontSizeChange}
        theme={theme}
        onThemeChange={handleThemeChange}
        themeTokens={themeTokens}
        elapsedSeconds={elapsedSeconds}
        showTimer={showTimer}
        onToggleShowTimer={() => setShowTimer((prev) => !prev)}
        isActiveUnitChecked={Boolean(activeUnitGrade)}
        checkedUnitsCount={checkedUnitsCount}
        uncheckedUnitsCount={uncheckedUnitsCount}
        isChecking={isChecking}
        onCheckActiveUnit={handleCheckActiveUnit}
        onCheckAllUnits={handleCheckAllUnits}
        onResetActiveUnit={handleResetActiveUnit}
        onResetSession={handleResetSession}
      />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex min-h-0 flex-1 flex-col overflow-hidden outline-none"
      >
        {/* API Error Banner */}
        {gradeError ? (
          <div
            role="alert"
            data-testid="study-grade-error"
            style={{
              backgroundColor: theme === "dark" ? "#3D1820" : "#FDECEC",
              borderColor: theme === "dark" ? "#F87171" : "#E5A0A4",
              color: theme === "dark" ? "#FECACA" : "#8C2D38",
            }}
            className="flex shrink-0 items-center justify-between gap-3 border-b px-3 py-2 text-xs font-semibold sm:px-5"
          >
            <div className="flex min-w-0 items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <p className="min-w-0">{gradeError}</p>
            </div>
            <button
              type="button"
              aria-label="Đóng thông báo lỗi"
              onClick={() => setGradeError(null)}
              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded hover:opacity-75 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {/* Unit Switcher Strip */}
        <div
          data-testid="study-unit-switcher"
          style={{
            backgroundColor: themeTokens.surfaceBg,
            borderColor: themeTokens.border,
          }}
          className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-1.5 sm:px-5"
        >
          {session.units.map((unit, idx) => {
            const isCurrent = unit.unitId === activeUnit.unitId;
            const uGrade = gradesByUnit[unit.unitId];
            const uAnswers = answersByUnit[unit.unitId] ?? {};
            const answeredCount = unit.questionGroups.reduce(
              (sum, g) =>
                sum +
                g.questions.filter((q) =>
                  isQuestionAnswered(uAnswers[q.questionNumber]),
                ).length,
              0,
            );
            const unitShortName =
              unit.unitType === "group" && unit.questionGroups[0]
                ? QUESTION_TYPE_META[unit.questionGroups[0].questionType]
                    .shortLabel
                : `P${unit.passageNumber}`;

            return (
              <button
                key={unit.unitId}
                type="button"
                data-testid={`study-unit-tab-${idx}`}
                aria-current={isCurrent ? "page" : undefined}
                onClick={() => handleSelectUnit(unit.unitId)}
                style={
                  isCurrent
                    ? {
                        backgroundColor: themeTokens.accent,
                        borderColor: themeTokens.accent,
                        color: themeTokens.accentInk,
                      }
                    : {
                        backgroundColor: themeTokens.cardBg,
                        borderColor: themeTokens.border,
                        color: themeTokens.ink,
                      }
                }
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap transition-opacity hover:opacity-90 cursor-pointer tabular-nums"
              >
                <span>Phần {idx + 1}</span>
                <span className="opacity-85">· {unitShortName}</span>
                <span
                  style={
                    isCurrent
                      ? {
                          backgroundColor: "rgba(255,255,255,0.2)",
                          color: themeTokens.accentInk,
                        }
                      : uGrade
                        ? {
                            backgroundColor: themeTokens.answeredBg,
                            color: themeTokens.answeredInk,
                          }
                        : {
                            backgroundColor: themeTokens.mutedBg,
                            color: themeTokens.inkMuted,
                          }
                  }
                  className="rounded px-1.5 py-0.5 text-[10px] font-bold"
                >
                  {uGrade
                    ? `${uGrade.score}/${uGrade.totalQuestions}`
                    : `${answeredCount}/${unit.questionCount}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Desktop Split-Screen vs Mobile Tabs */}
        {isDesktop ? (
          <Group
            orientation="horizontal"
            resizeTargetMinimumSize={{ coarse: 20, fine: 10 }}
            className="min-h-0 flex-1"
          >
            <Panel
              id="study-passage-panel"
              defaultSize="50%"
              minSize="28%"
              maxSize="72%"
              className="h-full"
            >
              {passagePaneNode}
            </Panel>

            <Separator
              id="study-divider"
              data-testid="study-resizer"
              aria-label="Kéo để thay đổi tỷ lệ chiều rộng giữa bài đọc và câu hỏi"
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
              id="study-questions-panel"
              defaultSize="50%"
              minSize="28%"
              maxSize="72%"
              className="h-full"
            >
              {questionsPaneNode}
            </Panel>
          </Group>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
            <div
              role="tablist"
              aria-label="Chuyển đổi giữa bài đọc và câu hỏi luyện tập"
              style={{
                backgroundColor: themeTokens.cardBg,
                borderColor: themeTokens.border,
              }}
              className="grid shrink-0 grid-cols-2 border-b"
            >
              <button
                type="button"
                role="tab"
                id="study-mobile-tab-passage"
                data-testid="study-mobile-tab-passage"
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
                  "relative inline-flex h-10 items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer sm:h-11",
                  mobileTab === "passage" &&
                    "after:absolute after:inset-x-0 after:bottom-0 after:border-b-[3px] after:border-current",
                )}
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Bài đọc</span>
              </button>

              <button
                type="button"
                role="tab"
                id="study-mobile-tab-questions"
                data-testid="study-mobile-tab-questions"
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
                  "relative inline-flex h-10 items-center justify-center gap-2 text-xs font-bold transition-colors cursor-pointer sm:h-11",
                  mobileTab === "questions" &&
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
                aria-labelledby="study-mobile-tab-passage"
                aria-hidden={mobileTab !== "passage"}
                inert={mobileTab !== "passage"}
                className={cn(
                  "h-full w-full",
                  mobileTab === "passage"
                    ? "relative z-10 visible"
                    : "pointer-events-none invisible absolute inset-0 z-0",
                )}
              >
                {passagePaneNode}
              </div>

              <div
                role="tabpanel"
                aria-labelledby="study-mobile-tab-questions"
                aria-hidden={mobileTab !== "questions"}
                inert={mobileTab !== "questions"}
                className={cn(
                  "h-full w-full",
                  mobileTab === "questions"
                    ? "relative z-10 visible"
                    : "pointer-events-none invisible absolute inset-0 z-0",
                )}
              >
                {questionsPaneNode}
              </div>
            </div>
          </div>
        )}
      </main>

      <StudyPalette
        session={session}
        activeUnitId={activeUnit.unitId}
        activeQuestionNumber={activeQuestionNumber}
        answersByUnit={answersByUnit}
        flaggedByUnit={flaggedByUnit}
        gradesByUnit={gradesByUnit}
        onJumpToUnitQuestion={handleJumpToUnitQuestion}
        themeTokens={themeTokens}
      />
    </div>
  );
}
