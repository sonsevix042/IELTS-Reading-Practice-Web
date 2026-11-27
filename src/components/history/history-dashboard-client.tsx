"use client";

import {
  Award,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  FilterX,
  FolderSearch,
  History,
  Layers,
  Search,
  SlidersHorizontal,
  Target,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { filterAndSortHistoryAttempts } from "@/lib/history-analytics";
import type {
  HistoryAnalyticsDTO,
  HistoryAttemptSummaryDTO,
  HistorySortOption,
  TestModeValue,
} from "@/lib/ielts-types";
import { cn } from "@/lib/utils";
import { BandTrendChart } from "./band-trend-chart";
import { HistoryAttemptCard } from "./history-attempt-card";

interface HistoryDashboardClientProps {
  initialAttempts: HistoryAttemptSummaryDTO[];
  initialAnalytics: HistoryAnalyticsDTO;
  initialMode?: "ALL" | TestModeValue;
  initialQ?: string;
  initialSort?: HistorySortOption;
}

type ModeFilter = "ALL" | TestModeValue;

function getAccuracyTone(percent: number): {
  barColor: string;
  badgeVariant: "emerald" | "teal" | "amber" | "burgundy";
} {
  if (percent >= 75) {
    return { barColor: "#136F46", badgeVariant: "emerald" };
  }
  if (percent >= 50) {
    return { barColor: "#0F5C5C", badgeVariant: "teal" };
  }
  if (percent >= 25) {
    return { barColor: "#B45309", badgeVariant: "amber" };
  }
  return { barColor: "#8C2D38", badgeVariant: "burgundy" };
}

export function HistoryDashboardClient({
  initialAttempts,
  initialAnalytics,
  initialMode = "ALL",
  initialQ = "",
  initialSort = "newest",
}: HistoryDashboardClientProps) {
  const [searchQuery, setSearchQuery] = useState(initialQ);
  const [modeFilter, setModeFilter] = useState<ModeFilter>(initialMode);
  const [sortOption, setSortOption] = useState<HistorySortOption>(initialSort);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    modeFilter !== "ALL" ||
    sortOption !== "newest";

  const resetFilters = () => {
    setSearchQuery("");
    setModeFilter("ALL");
    setSortOption("newest");
  };

  const filteredAttempts = useMemo(
    () =>
      filterAndSortHistoryAttempts(initialAttempts, {
        mode: modeFilter,
        q: searchQuery,
        sort: sortOption,
      }),
    [initialAttempts, modeFilter, searchQuery, sortOption],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Studio Page Header */}
      <section
        aria-labelledby="history-heading"
        className="rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_3px_rgba(26,34,48,0.04)] sm:p-7"
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#B8D8D6] bg-[#ECF4F3] px-3 py-1 text-xs font-semibold text-[#0F5C5C]">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Lịch sử &amp; Phân tích Tiến độ</span>
            </div>
            <h1
              id="history-heading"
              className="text-2xl font-bold tracking-tight text-[#1A2230] sm:text-3xl"
            >
              Lịch sử làm bài &amp; Thống kê năng lực cá nhân
            </h1>
            <p className="text-sm leading-relaxed text-[#4B5565] sm:text-base">
              Theo dõi xu hướng Band Score qua từng lần luyện đề, nhận diện
              những dạng câu hỏi còn hay sai để ôn tập đúng trọng tâm và mở lại
              bài giải kèm dẫn chứng bất cứ lúc nào.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-3">
            <Link
              href="/"
              className={buttonVariants({ variant: "outline", size: "md" })}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Kho đề luyện tập</span>
            </Link>
          </div>
        </div>
      </section>

      {initialAnalytics.totalCompletedCount === 0 ? (
        /* Empty State 1: 0 completed attempts */
        <section
          aria-label="Chưa có lịch sử làm bài"
          data-testid="history-empty-state"
          className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-14 text-center"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#ECF4F3] text-[#0F5C5C]">
            <BookOpenCheck className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-[#1A2230]">
            Bạn chưa hoàn thành lượt làm bài nào
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5565]">
            Hãy chọn một bài Passage lẻ 20 phút hoặc đề Full Test 60 phút trong
            Kho đề để bắt đầu ghi nhận lịch sử làm bài và phân tích điểm mạnh –
            điểm yếu của riêng bạn.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              data-testid="history-empty-cta"
              className={buttonVariants({ variant: "primary", size: "md" })}
            >
              <Layers className="h-4 w-4" aria-hidden="true" />
              <span>Khám phá Kho đề</span>
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* 4 Summary KPI Cards */}
          <section aria-label="Chỉ số tổng hợp tiến độ">
            <div
              data-testid="history-kpi-grid"
              className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div
                data-testid="history-kpi-total"
                className="flex flex-col justify-between rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_2px_rgba(26,34,48,0.03)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4B5565]">
                    Tổng lượt hoàn thành
                  </span>
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-[#136F46]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-3xl font-bold text-[#1A2230] tabular-nums">
                  {initialAnalytics.totalCompletedCount}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#4B5565] tabular-nums">
                  {initialAnalytics.fullTestCount} Full Test ·{" "}
                  {initialAnalytics.singlePassageCount} Passage lẻ
                </p>
              </div>

              <div
                data-testid="history-kpi-avg-band"
                className="flex flex-col justify-between rounded-2xl border border-[#B8D8D6] bg-[#ECF4F3]/55 p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#0F5C5C]">
                    Band Score trung bình
                  </span>
                  <Award
                    className="h-4 w-4 shrink-0 text-[#0F5C5C]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-serif text-4xl font-bold tracking-tight text-[#0F5C5C] tabular-nums">
                  {initialAnalytics.averageBandScore !== null
                    ? initialAnalytics.averageBandScore.toFixed(1)
                    : "—"}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#3B5555] tabular-nums">
                  {initialAnalytics.officialBandCount} chính thức ·{" "}
                  {initialAnalytics.estimatedBandCount} ước lượng
                </p>
              </div>

              <div
                data-testid="history-kpi-best-band"
                className="flex flex-col justify-between rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_2px_rgba(26,34,48,0.03)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4B5565]">
                    Band Score cao nhất
                  </span>
                  <Award
                    className="h-4 w-4 shrink-0 text-[#8C2D38]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 font-serif text-4xl font-bold tracking-tight text-[#8C2D38] tabular-nums">
                  {initialAnalytics.highestBandScore !== null
                    ? initialAnalytics.highestBandScore.toFixed(1)
                    : "—"}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#4B5565] tabular-nums">
                  {initialAnalytics.highestOfficialBandScore !== null
                    ? `Full Test cao nhất: Band ${initialAnalytics.highestOfficialBandScore.toFixed(1)}`
                    : "Hiện tính trên các lượt Passage lẻ (ước lượng)"}
                </p>
              </div>

              <div
                data-testid="history-kpi-avg-accuracy"
                className="flex flex-col justify-between rounded-2xl border border-[#E4E2DC] bg-white p-5 shadow-[0_1px_2px_rgba(26,34,48,0.03)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#4B5565]">
                    Độ chính xác trung bình
                  </span>
                  <Target
                    className="h-4 w-4 shrink-0 text-[#0F5C5C]"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-3xl font-bold text-[#1A2230] tabular-nums">
                  {initialAnalytics.averageAccuracyPercent !== null
                    ? `${initialAnalytics.averageAccuracyPercent.toFixed(1)}%`
                    : "—"}
                </p>
                <div className="mt-2">
                  <div
                    role="progressbar"
                    aria-valuenow={initialAnalytics.averageAccuracyPercent ?? 0}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Độ chính xác trung bình toàn bộ lịch sử"
                    className="h-2 w-full overflow-hidden rounded-full bg-[#E4E2DC]"
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, initialAnalytics.averageAccuracyPercent ?? 0))}%`,
                        backgroundColor: getAccuracyTone(
                          initialAnalytics.averageAccuracyPercent ?? 0,
                        ).barColor,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Band Trend Chart + Cumulative Question Type Strength/Weakness */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <BandTrendChart points={initialAnalytics.bandTrend} />
            </div>

            <div className="min-w-0 lg:col-span-5">
              <Card
                data-testid="history-question-type-stats"
                className="h-full min-w-0"
              >
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-[#EFECE5] pb-3.5">
                  <div className="flex items-center gap-2">
                    <BarChart3
                      className="h-4 w-4 shrink-0 text-[#0F5C5C]"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-bold text-[#1A2230]">
                      Điểm mạnh – Điểm yếu theo Dạng câu hỏi
                    </h2>
                  </div>

                  {initialAnalytics.cumulativeQuestionTypeStats.length > 0 &&
                  initialAnalytics.weakestAccuracy === null ? (
                    <Badge variant="emerald">
                      Hoàn thành xuất sắc mọi dạng bài
                    </Badge>
                  ) : (
                    <span className="text-xs font-medium text-[#4B5565] tabular-nums">
                      {initialAnalytics.cumulativeQuestionTypeStats.length} dạng
                      đã luyện
                    </span>
                  )}
                </CardHeader>

                <CardContent className="space-y-3 pt-4">
                  {initialAnalytics.cumulativeQuestionTypeStats.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#D5D1C7] bg-[#FAF9F6] px-4 py-6 text-center text-xs text-[#4B5565]">
                      Chưa có dữ liệu chi tiết theo dạng câu hỏi cho các lượt
                      này.
                    </p>
                  ) : (
                    initialAnalytics.cumulativeQuestionTypeStats.map((stat) => {
                      const tone = getAccuracyTone(stat.accuracyPercent);
                      return (
                        <div
                          key={stat.questionType}
                          data-testid={`history-type-stat-${stat.questionType}`}
                          className={cn(
                            "space-y-2 rounded-xl border p-3.5",
                            stat.isWeakest
                              ? "border-[#E5C6CA] bg-[#F8ECEE]/45"
                              : "border-[#EFECE5] bg-[#FAF9F6]",
                          )}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-semibold text-[#1A2230]">
                                  {stat.label}
                                </span>
                                {stat.isWeakest ? (
                                  <Badge
                                    variant="burgundy"
                                    data-testid={`history-weakest-badge-${stat.questionType}`}
                                  >
                                    Hay sai nhất
                                  </Badge>
                                ) : stat.needsImprovement ? (
                                  <Badge variant="amber">Cần cải thiện</Badge>
                                ) : (
                                  <Badge variant="emerald">Vững vàng</Badge>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-[#4B5565] tabular-nums">
                                Nhóm: {stat.categoryVi} · {stat.attemptsCount}{" "}
                                lượt
                              </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-2 tabular-nums">
                              <span className="text-sm font-bold text-[#1A2230]">
                                {stat.correctCount}/{stat.totalQuestions}
                              </span>
                              <Badge variant={tone.badgeVariant}>
                                {stat.accuracyPercent.toFixed(1)}%
                              </Badge>
                            </div>
                          </div>

                          <div
                            role="progressbar"
                            aria-valuenow={stat.accuracyPercent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-label={`Độ chính xác tích lũy dạng ${stat.label}`}
                            className="h-2 w-full overflow-hidden rounded-full bg-[#E4E2DC]"
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(100, Math.max(0, stat.accuracyPercent))}%`,
                                backgroundColor: tone.barColor,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Search, Filter & Attempts History List */}
          <section
            aria-labelledby="history-attempts-heading"
            data-testid="history-attempts-section"
            className="space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="history-attempts-heading"
                className="text-lg font-bold text-[#1A2230]"
              >
                Danh sách các lượt làm bài
              </h2>
              <span
                role="status"
                aria-live="polite"
                className="text-xs font-medium text-[#4B5565] tabular-nums"
              >
                Hiển thị{" "}
                <strong className="text-[#1A2230]">
                  {filteredAttempts.length}
                </strong>{" "}
                / {initialAttempts.length} lượt làm bài
              </span>
            </div>

            <search aria-label="Tìm kiếm và lọc lịch sử làm bài">
              <div className="rounded-2xl border border-[#E4E2DC] bg-white p-4 shadow-[0_1px_2px_rgba(26,34,48,0.03)] sm:p-5">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="min-w-0 lg:col-span-5">
                    <label
                      htmlFor="history-search-input"
                      className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
                    >
                      Tìm theo tên đề hoặc nguồn
                    </label>
                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6E7787]"
                        aria-hidden="true"
                      />
                      <input
                        id="history-search-input"
                        data-testid="history-search-input"
                        name="q"
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Nhập tên đề, nguồn hoặc chủ đề..."
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] pl-9 pr-3 text-sm text-[#1A2230] placeholder:text-[#6E7787] focus:border-[#0F5C5C] focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="min-w-0 sm:col-span-6 lg:col-span-4">
                    <span className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-[#4B5565]">
                      <SlidersHorizontal
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      <span>Chế độ làm bài</span>
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { value: "ALL", label: "Tất cả" },
                          { value: "FULL_TEST", label: "Full Test" },
                          { value: "SINGLE_PASSAGE", label: "Passage lẻ" },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.value}
                          type="button"
                          data-testid={`history-filter-mode-${item.value}`}
                          aria-pressed={modeFilter === item.value}
                          onClick={() => setModeFilter(item.value)}
                          className={cn(
                            "min-h-10 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap",
                            modeFilter === item.value
                              ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                              : "border-[#E4E2DC] bg-[#F7F6F2] text-[#4B5565] hover:bg-[#ECE9E0] hover:text-[#1A2230]",
                          )}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="min-w-0 sm:col-span-6 lg:col-span-3">
                    <label
                      htmlFor="history-sort-select"
                      className="mb-1.5 block text-xs font-semibold text-[#4B5565]"
                    >
                      Sắp xếp theo
                    </label>
                    <select
                      id="history-sort-select"
                      data-testid="history-sort-select"
                      value={sortOption}
                      onChange={(e) =>
                        setSortOption(e.target.value as HistorySortOption)
                      }
                      className="h-10 w-full rounded-lg border border-[#D5D1C7] bg-[#FAF9F6] px-3 text-sm text-[#1A2230] focus:border-[#0F5C5C] focus:bg-white"
                    >
                      <option value="newest">Mới nhất</option>
                      <option value="oldest">Cũ nhất</option>
                      <option value="highest_band">Band cao nhất</option>
                      <option value="highest_score">Điểm cao nhất</option>
                    </select>
                  </div>
                </div>

                {hasActiveFilters ? (
                  <div className="mt-3 flex justify-end border-t border-[#EFECE5] pt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      data-testid="history-reset-filters"
                      onClick={resetFilters}
                    >
                      <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Xóa bộ lọc</span>
                    </Button>
                  </div>
                ) : null}
              </div>
            </search>

            {filteredAttempts.length === 0 ? (
              /* Empty State 2: Filter/search returned 0 items */
              <div
                data-testid="history-filter-empty"
                className="rounded-2xl border border-dashed border-[#D5D1C7] bg-white px-6 py-12 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F7F6F2] text-[#4B5565]">
                  <FolderSearch className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#1A2230]">
                  Không tìm thấy lượt làm bài nào khớp bộ lọc
                </h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5565]">
                  Thử đổi từ khóa tìm kiếm, chọn chế độ Tất cả hoặc xóa bộ lọc
                  hiện tại để xem toàn bộ lịch sử làm bài.
                </p>
                <div className="mt-6">
                  <Button
                    variant="primary"
                    size="md"
                    data-testid="history-empty-reset-filters"
                    onClick={resetFilters}
                  >
                    <FilterX className="h-4 w-4" aria-hidden="true" />
                    <span>Xóa bộ lọc</span>
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="space-y-4">
                {filteredAttempts.map((attempt) => (
                  <HistoryAttemptCard
                    key={attempt.attemptId}
                    attempt={attempt}
                  />
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}