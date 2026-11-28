"use client";

import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Check,
  Clock,
  FilePlus2,
  FilterX,
  FolderSearch,
  Layers,
  ListChecks,
  Scissors,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  MAX_STUDY_UNITS,
  QUESTION_TYPES,
  QUESTION_TYPE_META,
  type QuestionTypeValue,
  type StudyCatalogDTO,
  type StudyCatalogGroupDTO,
  type StudyCatalogPassageDTO,
  type StudyCatalogTestDTO,
  type StudyModeValue,
} from "@/lib/ielts-types";
import { cn } from "@/lib/utils";
import { buttonVariants } from "../ui/button";

interface StudyBuilderClientProps {
  catalog: StudyCatalogDTO;
}

interface FlattenedGroupItem {
  group: StudyCatalogGroupDTO;
  passage: StudyCatalogPassageDTO;
  test: StudyCatalogTestDTO;
}

interface FlattenedPassageItem {
  passage: StudyCatalogPassageDTO;
  test: StudyCatalogTestDTO;
}

export function StudyBuilderClient({ catalog }: StudyBuilderClientProps) {
  const [activeTab, setActiveTab] = useState<StudyModeValue>("groups");
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>([]);
  const [selectedPassageIds, setSelectedPassageIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [testFilter, setTestFilter] = useState<string>("ALL");
  const [selectedTypes, setSelectedTypes] = useState<QuestionTypeValue[]>([]);
  const [limitFeedback, setLimitFeedback] = useState<string | null>(null);

  const allGroupItems = useMemo<FlattenedGroupItem[]>(() => {
    const items: FlattenedGroupItem[] = [];
    for (const test of catalog.tests) {
      for (const passage of test.passages) {
        for (const group of passage.groups) {
          items.push({ group, passage, test });
        }
      }
    }
    return items;
  }, [catalog.tests]);

  const allPassageItems = useMemo<FlattenedPassageItem[]>(() => {
    const items: FlattenedPassageItem[] = [];
    for (const test of catalog.tests) {
      for (const passage of test.passages) {
        items.push({ passage, test });
      }
    }
    return items;
  }, [catalog.tests]);

  const groupItemById = useMemo(() => {
    const map = new Map<string, FlattenedGroupItem>();
    for (const item of allGroupItems) {
      map.set(item.group.id, item);
    }
    return map;
  }, [allGroupItems]);

  const passageItemById = useMemo(() => {
    const map = new Map<string, FlattenedPassageItem>();
    for (const item of allPassageItems) {
      map.set(item.passage.id, item);
    }
    return map;
  }, [allPassageItems]);

  const groupCountByType = useMemo(() => {
    const counts = new Map<QuestionTypeValue, number>();
    for (const qt of QUESTION_TYPES) {
      counts.set(qt, 0);
    }
    for (const item of allGroupItems) {
      if (testFilter !== "ALL" && item.test.id !== testFilter) continue;
      counts.set(
        item.group.questionType,
        (counts.get(item.group.questionType) ?? 0) + 1,
      );
    }
    return counts;
  }, [allGroupItems, testFilter]);

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allGroupItems.filter(({ group, passage, test }) => {
      if (testFilter !== "ALL" && test.id !== testFilter) {
        return false;
      }
      if (
        selectedTypes.length > 0 &&
        !selectedTypes.includes(group.questionType)
      ) {
        return false;
      }
      if (q) {
        const meta = QUESTION_TYPE_META[group.questionType];
        const haystack =
          `${test.title} ${test.source} ${test.topic} ${passage.title} passage ${passage.passageNumber} ${meta.label} ${meta.shortLabel} ${meta.categoryVi} ${group.questionType}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [allGroupItems, searchQuery, testFilter, selectedTypes]);

  const filteredPassages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPassageItems.filter(({ passage, test }) => {
      if (testFilter !== "ALL" && test.id !== testFilter) {
        return false;
      }
      if (q) {
        const typeText = passage.questionTypes
          .map(
            (qt) =>
              `${QUESTION_TYPE_META[qt].label} ${QUESTION_TYPE_META[qt].shortLabel} ${qt}`,
          )
          .join(" ");
        const haystack =
          `${test.title} ${test.source} ${test.topic} ${passage.title} ${passage.subtitle ?? ""} passage ${passage.passageNumber} ${typeText}`.toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [allPassageItems, searchQuery, testFilter]);

  const activeSelectedIds =
    activeTab === "groups" ? selectedGroupIds : selectedPassageIds;

  const activeTotalQuestions = useMemo(() => {
    if (activeTab === "groups") {
      return selectedGroupIds.reduce(
        (sum, id) => sum + (groupItemById.get(id)?.group.questionCount ?? 0),
        0,
      );
    }
    return selectedPassageIds.reduce(
      (sum, id) => sum + (passageItemById.get(id)?.passage.totalQuestions ?? 0),
      0,
    );
  }, [
    activeTab,
    selectedGroupIds,
    selectedPassageIds,
    groupItemById,
    passageItemById,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    testFilter !== "ALL" ||
    (activeTab === "groups" && selectedTypes.length > 0);

  const isAtLimit = activeSelectedIds.length >= MAX_STUDY_UNITS;
  const noticeText =
    limitFeedback ??
    (isAtLimit
      ? `Đã đạt giới hạn tối đa ${MAX_STUDY_UNITS}/${MAX_STUDY_UNITS} phần cho mỗi phiên luyện tập.`
      : null);

  const handleTabChange = (nextTab: StudyModeValue) => {
    setActiveTab(nextTab);
    setLimitFeedback(null);
  };

  const handleToggleType = (qt: QuestionTypeValue) => {
    setSelectedTypes((prev) =>
      prev.includes(qt) ? prev.filter((item) => item !== qt) : [...prev, qt],
    );
  };

  const handleToggleGroup = (groupId: string) => {
    setSelectedGroupIds((prev) => {
      if (prev.includes(groupId)) {
        setLimitFeedback(null);
        return prev.filter((id) => id !== groupId);
      }
      if (prev.length >= MAX_STUDY_UNITS) {
        setLimitFeedback(
          `Mỗi phiên luyện tập tối đa ${MAX_STUDY_UNITS} phần. Hãy bỏ bớt 1 nhóm trước khi chọn thêm.`,
        );
        return prev;
      }
      setLimitFeedback(null);
      return [...prev, groupId];
    });
  };

  const handleTogglePassage = (passageId: string) => {
    setSelectedPassageIds((prev) => {
      if (prev.includes(passageId)) {
        setLimitFeedback(null);
        return prev.filter((id) => id !== passageId);
      }
      if (prev.length >= MAX_STUDY_UNITS) {
        setLimitFeedback(
          `Mỗi phiên luyện tập tối đa ${MAX_STUDY_UNITS} Passage. Hãy bỏ bớt 1 Passage trước khi chọn thêm.`,
        );
        return prev;
      }
      setLimitFeedback(null);
      return [...prev, passageId];
    });
  };

  const handleQuickSelectGroups3 = () => {
    const nextIds = filteredGroups.slice(0, 3).map((item) => item.group.id);
    setSelectedGroupIds(nextIds);
    setLimitFeedback(null);
  };

  const handleSelectAllFilteredGroups = () => {
    const nextIds = filteredGroups
      .slice(0, MAX_STUDY_UNITS)
      .map((item) => item.group.id);
    setSelectedGroupIds(nextIds);
    if (filteredGroups.length > MAX_STUDY_UNITS) {
      setLimitFeedback(
        `Danh sách đang lọc có ${filteredGroups.length} nhóm; hệ thống đã chọn tối đa ${MAX_STUDY_UNITS}/${MAX_STUDY_UNITS} nhóm đầu tiên.`,
      );
    } else {
      setLimitFeedback(null);
    }
  };

  const handleClearGroups = () => {
    setSelectedGroupIds([]);
    setLimitFeedback(null);
  };

  const handleQuickSelectPassages3 = () => {
    const nextIds = filteredPassages.slice(0, 3).map((item) => item.passage.id);
    setSelectedPassageIds(nextIds);
    setLimitFeedback(null);
  };

  const handleClearPassages = () => {
    setSelectedPassageIds([]);
    setLimitFeedback(null);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setTestFilter("ALL");
    setSelectedTypes([]);
  };

  const sessionHref =
    activeSelectedIds.length > 0
      ? `/study/session?mode=${activeTab}&ids=${activeSelectedIds.map((id) => encodeURIComponent(id)).join(",")}`
      : "";

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-7 sm:px-6 lg:px-8">
        {/* Hero Band */}
        <section
          aria-labelledby="study-builder-heading"
          className="rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_3px_rgba(26,34,48,0.04)] sm:p-7"
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 max-w-3xl space-y-2">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#B8D8D6] bg-[#ECF4F3] px-3 py-1 text-xs font-semibold text-[#0F5C5C]">
                <BookOpenCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Chế độ Luyện tập · Không giới hạn thời gian</span>
              </div>
              <h1
                id="study-builder-heading"
                className="text-2xl font-bold tracking-tight text-[#1A2230] sm:text-3xl"
              >
                Tự thiết kế phiên luyện Reading theo Dạng đề hoặc Passage
              </h1>
              <p className="text-sm leading-relaxed text-[#4B5565] sm:text-base">
                Tách biệt hoàn toàn với phòng thi đếm ngược: chỉ bật bộ đếm tăng
                dần nhẹ nhàng, không tự thu bài. Luyện chuyên sâu từng{" "}
                <strong className="font-semibold text-[#1A2230]">
                  Dạng đề kèm trích lọc đúng đoạn văn liên quan
                </strong>{" "}
                hoặc ghép tự do nhiều{" "}
                <strong className="font-semibold text-[#1A2230]">
                  Passage toàn văn
                </strong>{" "}
                từ bất kỳ đề nào trong kho.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2.5">
              <Link
                href="/"
                className={buttonVariants({ variant: "outline", size: "md" })}
              >
                <Layers className="h-4 w-4 text-[#0F5C5C]" aria-hidden="true" />
                <span>Về Kho đề Thi thử</span>
              </Link>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#EFECE5] pt-5">
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-3.5 py-3 sm:px-4">
              <p className="text-[11px] font-medium text-[#4B5565] sm:text-xs">
                Đề trong kho
              </p>
              <p className="mt-1 text-xl font-bold text-[#1A2230] tabular-nums sm:text-2xl">
                {catalog.stats.totalTests}
              </p>
            </div>
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-3.5 py-3 sm:px-4">
              <p className="text-[11px] font-medium text-[#4B5565] sm:text-xs">
                Tổng Passage
              </p>
              <p className="mt-1 text-xl font-bold text-[#0F5C5C] tabular-nums sm:text-2xl">
                {catalog.stats.totalPassages}
              </p>
            </div>
            <div className="rounded-xl border border-[#EFECE5] bg-[#FAF9F6] px-3.5 py-3 sm:px-4">
              <p className="text-[11px] font-medium text-[#4B5565] sm:text-xs">
                Nhóm dạng đề
              </p>
              <p className="mt-1 text-xl font-bold text-[#1A2230] tabular-nums sm:text-2xl">
                {catalog.stats.totalGroups}
              </p>
            </div>
          </div>
        </section>

        {/* Empty State 1: Catalog Empty */}
        {catalog.tests.length === 0 ? (
          <section
            data-testid="study-catalog-empty"
            className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-14 text-center"
          >
            <FolderSearch
              className="mx-auto h-10 w-10 text-[#6E7787]"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-lg font-bold text-[#1A2230]">
              Kho đề đang trống
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5565]">
              Hãy nạp ít nhất một đề IELTS Reading từ tệp JSON để bắt đầu tạo
              phiên luyện tập theo dạng đề hoặc theo Passage.
            </p>
            <div className="mt-5">
              <Link
                href="/import"
                className={buttonVariants({ variant: "primary", size: "lg" })}
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                <span>Nạp đề JSON ngay</span>
              </Link>
            </div>
          </section>
        ) : (
          <>
            {/* Mode Tabs (Independent selection states) */}
            <div className="rounded-2xl border border-[#E4E2DC] bg-white shadow-[0_1px_2px_rgba(26,34,48,0.03)]">
              <div
                role="tablist"
                aria-label="Chọn phương thức tạo phiên luyện tập"
                className="flex flex-nowrap items-stretch overflow-x-auto border-b border-[#E4E2DC] px-2 pt-2 sm:px-4"
              >
                <button
                  type="button"
                  role="tab"
                  id="study-tab-groups-btn"
                  data-testid="study-tab-groups"
                  aria-selected={activeTab === "groups"}
                  onClick={() => handleTabChange("groups")}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 px-3 py-3 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer sm:px-5 sm:text-sm",
                    activeTab === "groups"
                      ? "text-[#0F5C5C] after:absolute after:inset-x-2 after:bottom-0 after:border-b-[3px] after:border-[#0F5C5C]"
                      : "text-[#4B5565] hover:text-[#1A2230]",
                  )}
                >
                  <Scissors className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Luyện theo Dạng đề (Trích lọc đoạn văn)</span>
                  {selectedGroupIds.length > 0 ? (
                    <span className="inline-flex items-center rounded-full bg-[#ECF4F3] px-2 py-0.5 text-[11px] font-bold text-[#0F5C5C] tabular-nums">
                      {selectedGroupIds.length}
                    </span>
                  ) : null}
                </button>

                <button
                  type="button"
                  role="tab"
                  id="study-tab-passages-btn"
                  data-testid="study-tab-passages"
                  aria-selected={activeTab === "passages"}
                  onClick={() => handleTabChange("passages")}
                  className={cn(
                    "relative flex shrink-0 items-center gap-2 px-3 py-3 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer sm:px-5 sm:text-sm",
                    activeTab === "passages"
                      ? "text-[#0F5C5C] after:absolute after:inset-x-2 after:bottom-0 after:border-b-[3px] after:border-[#0F5C5C]"
                      : "text-[#4B5565] hover:text-[#1A2230]",
                  )}
                >
                  <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Luyện theo Passage (1 hoặc nhiều Passage)</span>
                  {selectedPassageIds.length > 0 ? (
                    <span className="inline-flex items-center rounded-full bg-[#ECF4F3] px-2 py-0.5 text-[11px] font-bold text-[#0F5C5C] tabular-nums">
                      {selectedPassageIds.length}
                    </span>
                  ) : null}
                </button>
              </div>

              {/* Search, Test Filter & Type Filter Panel */}
              <div className="space-y-4 p-4 sm:p-5">
                <search aria-label="Tìm kiếm và lọc danh sách luyện tập">
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
                    <div className="min-w-0 md:col-span-7">
                      <label
                        htmlFor="study-search-input"
                        className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
                      >
                        Tìm theo tên đề, Passage, chủ đề hoặc dạng bài
                      </label>
                      <div className="relative">
                        <Search
                          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7787]"
                          aria-hidden="true"
                        />
                        <input
                          id="study-search-input"
                          data-testid="study-search-input"
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="VD: Cambridge 19, Obsidian, Matching Headings..."
                          autoCorrect="off"
                          autoCapitalize="none"
                          spellCheck={false}
                          className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] pl-9 pr-3 text-sm text-[#1A2230] placeholder:text-[#6E7787] focus:border-[#0F5C5C] focus:bg-white"
                        />
                      </div>
                    </div>

                    <div className="min-w-0 md:col-span-5">
                      <label
                        htmlFor="study-test-filter"
                        className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
                      >
                        Lọc theo bộ đề
                      </label>
                      <select
                        id="study-test-filter"
                        data-testid="study-test-filter"
                        value={testFilter}
                        onChange={(e) => setTestFilter(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] px-3 text-sm text-[#1A2230] focus:border-[#0F5C5C] focus:bg-white"
                      >
                        <option value="ALL">
                          Tất cả đề trong kho ({catalog.tests.length} đề)
                        </option>
                        {catalog.tests.map((test) => (
                          <option key={test.id} value={test.id}>
                            {test.title} ({test.passages.length}P ·{" "}
                            {test.totalQuestions} câu)
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </search>

                {/* Multi-select 13 Question Types Filter (Tab 1 only) */}
                {activeTab === "groups" ? (
                  <div className="space-y-2 border-t border-[#EFECE5] pt-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#4B5565]">
                        Lọc đa chọn theo 13 dạng câu hỏi IELTS Reading
                        {selectedTypes.length > 0
                          ? ` (đang chọn ${selectedTypes.length} dạng)`
                          : ""}
                      </span>
                      {selectedTypes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setSelectedTypes([])}
                          className="text-xs font-semibold text-[#0F5C5C] underline-offset-2 hover:underline cursor-pointer"
                        >
                          Hiện lại tất cả dạng
                        </button>
                      ) : null}
                    </div>

                    <div
                      role="group"
                      aria-label="Lọc theo 13 dạng câu hỏi IELTS"
                      className="flex flex-wrap gap-1.5"
                    >
                      <button
                        type="button"
                        data-testid="study-type-filter-ALL"
                        aria-pressed={selectedTypes.length === 0}
                        onClick={() => setSelectedTypes([])}
                        className={cn(
                          "inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer",
                          selectedTypes.length === 0
                            ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                            : "border-[#D5D1C7] bg-[#FAF9F6] text-[#4B5565] hover:border-[#0F5C5C]/50 hover:text-[#1A2230]",
                        )}
                      >
                        <span>Tất cả 13 dạng</span>
                      </button>

                      {QUESTION_TYPES.map((qt) => {
                        const meta = QUESTION_TYPE_META[qt];
                        const isSelected = selectedTypes.includes(qt);
                        const count = groupCountByType.get(qt) ?? 0;
                        return (
                          <button
                            key={qt}
                            type="button"
                            data-testid={`study-type-filter-${qt}`}
                            aria-pressed={isSelected}
                            onClick={() => handleToggleType(qt)}
                            className={cn(
                              "inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                              isSelected
                                ? "border-[#0F5C5C] bg-[#ECF4F3] text-[#0F5C5C] ring-1 ring-[#0F5C5C]/30"
                                : "border-[#E4E2DC] bg-white text-[#4B5565] hover:border-[#B8D8D6] hover:bg-[#FAF9F6] hover:text-[#1A2230]",
                            )}
                          >
                            {isSelected ? (
                              <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                            ) : null}
                            <span>{meta.shortLabel}</span>
                            <span
                              className={cn(
                                "rounded px-1 text-[10px] font-bold",
                                isSelected
                                  ? "bg-[#0F5C5C] text-white"
                                  : "bg-[#F1EFE8] text-[#4B5565]",
                              )}
                            >
                              {count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {/* Quick Selection Utility Row */}
                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[#EFECE5] pt-3.5">
                  <p className="text-xs font-medium text-[#4B5565] tabular-nums">
                    {activeTab === "groups" ? (
                      <>
                        Hiển thị{" "}
                        <strong className="font-bold text-[#1A2230]">
                          {filteredGroups.length}
                        </strong>{" "}
                        nhóm dạng đề (tối đa chọn {MAX_STUDY_UNITS} nhóm/phiên)
                      </>
                    ) : (
                      <>
                        Hiển thị{" "}
                        <strong className="font-bold text-[#1A2230]">
                          {filteredPassages.length}
                        </strong>{" "}
                        Passage toàn văn (tối đa chọn {MAX_STUDY_UNITS}{" "}
                        Passage/phiên)
                      </>
                    )}
                  </p>

                  {activeTab === "groups" ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="study-quick-select-3"
                        disabled={filteredGroups.length === 0}
                        onClick={handleQuickSelectGroups3}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#B8D8D6] bg-[#ECF4F3] px-3 py-1 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#DFECEA] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chọn nhanh 3 nhóm đầu</span>
                      </button>

                      <button
                        type="button"
                        data-testid="study-select-all-filtered"
                        disabled={filteredGroups.length === 0}
                        onClick={handleSelectAllFilteredGroups}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#D5D1C7] bg-white px-3 py-1 text-xs font-semibold text-[#1A2230] transition-colors hover:bg-[#FAF9F6] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chọn tất cả đang lọc (tối đa 12)</span>
                      </button>

                      <button
                        type="button"
                        data-testid="study-clear-selection"
                        disabled={selectedGroupIds.length === 0}
                        onClick={handleClearGroups}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#E4E2DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#4B5565] transition-colors hover:bg-[#FDECEC] hover:text-[#8C2D38] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bỏ chọn hết</span>
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        data-testid="study-quick-select-passages-3"
                        disabled={filteredPassages.length === 0}
                        onClick={handleQuickSelectPassages3}
                        className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[#B8D8D6] bg-[#ECF4F3] px-3 py-1 text-xs font-semibold text-[#0F5C5C] transition-colors hover:bg-[#DFECEA] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Chọn nhanh 3 Passage đầu</span>
                      </button>

                      <button
                        type="button"
                        data-testid="study-clear-passages-selection"
                        disabled={selectedPassageIds.length === 0}
                        onClick={handleClearPassages}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-[#E4E2DC] bg-white px-2.5 py-1 text-xs font-semibold text-[#4B5565] transition-colors hover:bg-[#FDECEC] hover:text-[#8C2D38] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Bỏ chọn hết</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Tab Panel Content */}
            {activeTab === "groups" ? (
              <div
                role="tabpanel"
                aria-labelledby="study-tab-groups-btn"
                className="space-y-4"
              >
                {filteredGroups.length === 0 ? (
                  <div
                    data-testid="study-filter-empty"
                    className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-12 text-center"
                  >
                    <FilterX
                      className="mx-auto h-9 w-9 text-[#6E7787]"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 text-base font-bold text-[#1A2230]">
                      Không tìm thấy nhóm dạng đề phù hợp
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-xs text-[#4B5565] sm:text-sm">
                      Thử xóa bớt từ khóa tìm kiếm, đổi bộ đề hoặc bỏ chọn một
                      số dạng bài để xem thêm nhóm câu hỏi.
                    </p>
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        data-testid="study-reset-filters-btn"
                        onClick={handleResetFilters}
                        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F5C5C] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                      >
                        <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa bộ lọc</span>
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                    {filteredGroups.map(({ group, passage, test }) => {
                      const selectedIdx = selectedGroupIds.indexOf(group.id);
                      const isSelected = selectedIdx !== -1;
                      const meta = QUESTION_TYPE_META[group.questionType];
                      const isReduced =
                        group.relevantParagraphCount < group.totalParagraphCount;

                      return (
                        <button
                          key={group.id}
                          type="button"
                          data-testid={`study-group-card-${group.id}`}
                          aria-pressed={isSelected}
                          onClick={() => handleToggleGroup(group.id)}
                          className={cn(
                            "group flex w-full min-w-0 flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer",
                            isSelected
                              ? "border-[#0F5C5C] bg-[#F4FAF9] ring-2 ring-[#0F5C5C]/25"
                              : "border-[#E4E2DC] bg-white hover:border-[#B8D8D6] hover:shadow-xs",
                          )}
                        >
                          <div className="w-full min-w-0 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center rounded-md border border-[#D5D1C7] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-bold text-[#1A2230]">
                                  {meta.shortLabel}
                                </span>
                                <span className="inline-flex items-center rounded-md bg-[#F1EFE8] px-2 py-0.5 text-[11px] font-semibold text-[#4B5565] tabular-nums">
                                  Câu {group.startQuestion}–{group.endQuestion} ·{" "}
                                  {group.questionCount} câu
                                </span>
                              </div>

                              <span
                                aria-hidden="true"
                                className={cn(
                                  "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border px-1.5 text-[11px] font-bold tabular-nums transition-colors",
                                  isSelected
                                    ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                                    : "border-[#CFCBC0] bg-white text-[#6E7787] group-hover:border-[#0F5C5C]",
                                )}
                              >
                                {isSelected ? `#${selectedIdx + 1}` : "+"}
                              </span>
                            </div>

                            <div className="min-w-0 space-y-1">
                              <p className="text-sm font-bold leading-snug text-[#1A2230] [overflow-wrap:anywhere]">
                                {meta.label}
                              </p>
                              <p className="truncate text-xs font-semibold text-[#0F5C5C]">
                                {test.title} · Passage {passage.passageNumber}
                              </p>
                              <p className="line-clamp-2 text-xs leading-relaxed text-[#4B5565]">
                                {passage.title}
                              </p>
                            </div>
                          </div>

                          <div className="mt-3.5 flex w-full flex-wrap items-center justify-between gap-2 border-t border-[#EFECE5] pt-3">
                            <span
                              data-testid={`study-group-excerpt-badge-${group.id}`}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold tabular-nums",
                                isReduced
                                  ? "border-[#9CD1BC] bg-[#E6F4EE] text-[#115C42]"
                                  : "border-[#E4E2DC] bg-[#F7F6F2] text-[#4B5565]",
                              )}
                            >
                              <Scissors className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>
                                {isReduced
                                  ? `Chỉ đọc ${group.relevantParagraphCount}/${group.totalParagraphCount} đoạn liên quan`
                                  : `Đủ ${group.totalParagraphCount}/${group.totalParagraphCount} đoạn liên quan`}
                              </span>
                            </span>

                            {group.wordLimitLabel ? (
                              <span className="max-w-full truncate rounded bg-[#F8ECEE] px-1.5 py-0.5 text-[10px] font-bold text-[#8C2D38]">
                                {group.wordLimitLabel}
                              </span>
                            ) : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div
                role="tabpanel"
                aria-labelledby="study-tab-passages-btn"
                className="space-y-4"
              >
                {filteredPassages.length === 0 ? (
                  <div
                    data-testid="study-filter-empty"
                    className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-12 text-center"
                  >
                    <FilterX
                      className="mx-auto h-9 w-9 text-[#6E7787]"
                      aria-hidden="true"
                    />
                    <h2 className="mt-3 text-base font-bold text-[#1A2230]">
                      Không tìm thấy Passage phù hợp
                    </h2>
                    <p className="mx-auto mt-1 max-w-md text-xs text-[#4B5565] sm:text-sm">
                      Thử xóa bộ lọc tìm kiếm hoặc chọn lại toàn bộ kho đề.
                    </p>
                    {hasActiveFilters ? (
                      <button
                        type="button"
                        data-testid="study-reset-filters-btn"
                        onClick={handleResetFilters}
                        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0F5C5C] px-4 text-xs font-semibold text-white transition-opacity hover:opacity-90 cursor-pointer"
                      >
                        <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Xóa bộ lọc</span>
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {filteredPassages.map(({ passage, test }) => {
                      const selectedIdx = selectedPassageIds.indexOf(passage.id);
                      const isSelected = selectedIdx !== -1;

                      return (
                        <button
                          key={passage.id}
                          type="button"
                          data-testid={`study-passage-card-${passage.id}`}
                          aria-pressed={isSelected}
                          onClick={() => handleTogglePassage(passage.id)}
                          className={cn(
                            "group flex w-full min-w-0 flex-col justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer sm:p-5",
                            isSelected
                              ? "border-[#0F5C5C] bg-[#F4FAF9] ring-2 ring-[#0F5C5C]/25"
                              : "border-[#E4E2DC] bg-white hover:border-[#B8D8D6] hover:shadow-xs",
                          )}
                        >
                          <div className="w-full min-w-0 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center rounded-md border border-[#B8D8D6] bg-[#ECF4F3] px-2 py-0.5 text-[11px] font-bold text-[#0F5C5C] tabular-nums">
                                  Passage {passage.passageNumber}
                                </span>
                                <span className="truncate text-xs font-semibold text-[#4B5565]">
                                  {test.title}
                                </span>
                              </div>

                              <span
                                aria-hidden="true"
                                className={cn(
                                  "inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full border px-1.5 text-[11px] font-bold tabular-nums transition-colors",
                                  isSelected
                                    ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                                    : "border-[#CFCBC0] bg-white text-[#6E7787] group-hover:border-[#0F5C5C]",
                                )}
                              >
                                {isSelected ? `#${selectedIdx + 1}` : "+"}
                              </span>
                            </div>

                            <div className="min-w-0 space-y-1">
                              <h2 className="font-serif text-base font-bold leading-snug text-[#1A2230] sm:text-lg">
                                {passage.title}
                              </h2>
                              {passage.subtitle ? (
                                <p className="line-clamp-2 text-xs italic text-[#4B5565]">
                                  {passage.subtitle}
                                </p>
                              ) : null}
                              <p className="text-xs text-[#6E7787]">
                                {test.source} · {test.topic}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 space-y-2.5 border-t border-[#EFECE5] pt-3">
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#1A2230] tabular-nums">
                              <span className="inline-flex items-center rounded-md bg-[#F1EFE8] px-2 py-0.5 text-[11px]">
                                Toàn văn {passage.totalParagraphCount} đoạn
                              </span>
                              <span className="inline-flex items-center rounded-md bg-[#E6F4EE] px-2 py-0.5 text-[11px] text-[#115C42]">
                                {passage.totalQuestions} câu hỏi
                              </span>
                              <span className="inline-flex items-center rounded-md bg-[#FAF9F6] px-2 py-0.5 text-[11px] text-[#4B5565]">
                                {passage.groups.length} nhóm câu
                              </span>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                              {passage.questionTypes.map((qt) => (
                                <span
                                  key={qt}
                                  className="rounded border border-[#E4E2DC] bg-[#FAF9F6] px-2 py-0.5 text-[11px] font-medium text-[#4B5565]"
                                >
                                  {QUESTION_TYPE_META[qt].shortLabel}
                                </span>
                              ))}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Sticky Bottom Summary Bar */}
      {catalog.tests.length > 0 ? (
        <div
          data-testid="study-selection-bar"
          className="sticky bottom-0 z-20 border-t border-[#D5D1C7] bg-white/95 shadow-[0_-4px_16px_rgba(26,34,48,0.06)] backdrop-blur-sm"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                <span
                  data-testid="study-selected-count"
                  className="inline-flex items-center rounded-md bg-[#0F5C5C] px-2.5 py-0.5 text-xs font-bold text-white tabular-nums"
                >
                  {activeSelectedIds.length}/{MAX_STUDY_UNITS}{" "}
                  {activeTab === "groups" ? "nhóm" : "Passage"}
                </span>

                <span
                  data-testid="study-selected-questions"
                  className="font-bold text-[#1A2230] tabular-nums"
                >
                  {activeTotalQuestions} câu hỏi
                </span>

                <span className="inline-flex items-center gap-1 rounded-md border border-[#B8D8D6] bg-[#ECF4F3] px-2 py-0.5 text-[11px] font-semibold text-[#0F5C5C]">
                  <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Không giới hạn thời gian</span>
                </span>
              </div>

              {noticeText ? (
                <p
                  role="status"
                  aria-live="polite"
                  data-testid="study-limit-notice"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#92400E]"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{noticeText}</span>
                </p>
              ) : (
                <p className="text-[11px] text-[#4B5565] sm:text-xs">
                  {activeTab === "groups"
                    ? "Mỗi nhóm dạng đề sẽ tự động hiển thị đúng các đoạn văn liên quan."
                    : "Mỗi Passage được giữ nguyên toàn văn và làm bài độc lập trong cùng phiên."}
                </p>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {activeSelectedIds.length === 0 ? (
                <button
                  type="button"
                  disabled
                  data-testid="study-start-btn"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#D5D1C7] px-5 text-sm font-bold text-[#4B5565] cursor-not-allowed sm:w-auto"
                >
                  <span>Bắt đầu Luyện tập</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <Link
                  href={sessionHref}
                  data-testid="study-start-btn"
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0F5C5C] px-5 text-sm font-bold text-white shadow-xs transition-opacity hover:opacity-90 sm:w-auto"
                >
                  <span>Bắt đầu Luyện tập</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
