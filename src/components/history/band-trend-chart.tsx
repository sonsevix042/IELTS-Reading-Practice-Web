"use client";

import { TrendingUp } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import type { BandTrendPointDTO } from "@/lib/ielts-types";
import { cn } from "@/lib/utils";

interface BandTrendChartProps {
  points: readonly BandTrendPointDTO[];
}

const SVG_WIDTH = 640;
const SVG_HEIGHT = 240;
const PAD_LEFT = 42;
const PAD_RIGHT = 24;
const PAD_TOP = 22;
const PAD_BOTTOM = 34;
const PLOT_WIDTH = SVG_WIDTH - PAD_LEFT - PAD_RIGHT;
const PLOT_HEIGHT = SVG_HEIGHT - PAD_TOP - PAD_BOTTOM;
const Y_GRID_BANDS = [0, 3, 5, 7, 9] as const;

function yForBand(bandScore: number): number {
  const safeBand = Number.isFinite(bandScore)
    ? Math.max(0, Math.min(9, bandScore))
    : 0;
  return PAD_TOP + ((9 - safeBand) / 9) * PLOT_HEIGHT;
}

function xForIndex(idx: number, total: number): number {
  if (total <= 1) {
    return PAD_LEFT + PLOT_WIDTH / 2;
  }
  return PAD_LEFT + (idx / (total - 1)) * PLOT_WIDTH;
}

function shouldShowXAxisLabel(idx: number, total: number): boolean {
  if (total <= 7) return true;
  if (idx === 0 || idx === total - 1) return true;
  const step = Math.ceil(total / 6);
  if (idx % step !== 0) return false;
  if (total - 1 - idx < Math.max(1, Math.floor(step * 0.6))) {
    return false;
  }
  return true;
}

export function BandTrendChart({ points }: BandTrendChartProps) {
  const [selectedAttemptId, setSelectedAttemptId] = useState<string | null>(
    points[points.length - 1]?.attemptId ?? null,
  );

  const activePoint =
    points.find((pt) => pt.attemptId === selectedAttemptId) ??
    points[points.length - 1] ??
    null;

  const coordinates = points.map((pt, idx) => ({
    point: pt,
    x: xForIndex(idx, points.length),
    y: yForBand(pt.bandScore),
  }));

  const polylinePoints = coordinates
    .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    coordinates.length >= 2
      ? `M ${coordinates[0].x.toFixed(1)} ${(PAD_TOP + PLOT_HEIGHT).toFixed(1)} ` +
        coordinates
          .map((c) => `L ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
          .join(" ") +
        ` L ${coordinates[coordinates.length - 1].x.toFixed(1)} ${(PAD_TOP + PLOT_HEIGHT).toFixed(1)} Z`
      : null;

  const svgAriaLabel =
    points.length === 1
      ? `Biểu đồ xu hướng Band Score gồm 1 lượt làm bài: Band ${points[0].bandScore.toFixed(1)} (${points[0].isEstimatedBand ? "Ước lượng" : "Chính thức"}).`
      : `Biểu đồ xu hướng Band Score qua ${points.length} lượt làm bài từ ${points[0].bandScore.toFixed(1)} đến ${points[points.length - 1].bandScore.toFixed(1)}.`;

  return (
    <Card data-testid="history-band-trend-card" className="min-w-0">
      <CardHeader className="flex flex-col gap-3 border-b border-[#EFECE5] pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <TrendingUp
            className="h-4 w-4 shrink-0 text-[#0F5C5C]"
            aria-hidden="true"
          />
          <h2 className="text-base font-bold text-[#1A2230]">
            Xu hướng Band Score theo thời gian
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-[#4B5565]">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full bg-[#0F5C5C]"
            />
            <span>Band chính thức (Full Test)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 rounded-full border-2 border-[#B45309] bg-[#FFFBEB]"
            />
            <span>Band ước lượng (Passage lẻ)</span>
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="w-full overflow-hidden rounded-xl border border-[#EFECE5] bg-[#FAF9F6] p-2 sm:p-3">
          <svg
            role="img"
            aria-label={svgAriaLabel}
            viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
            className="block h-auto w-full"
          >
            <title>{svgAriaLabel}</title>
            <desc>
              Thang điểm IELTS Academic Reading từ 0.0 đến 9.0 sắp xếp từ lượt cũ
              nhất bên trái sang lượt mới nhất bên phải.
            </desc>

            {/* Horizontal reference gridlines (0.0 .. 9.0) */}
            {Y_GRID_BANDS.map((band) => {
              const y = yForBand(band);
              return (
                <g key={band}>
                  <line
                    x1={PAD_LEFT}
                    y1={y}
                    x2={SVG_WIDTH - PAD_RIGHT}
                    y2={y}
                    stroke={band === 0 ? "#D5D1C7" : "#E6E3DC"}
                    strokeWidth={band === 0 ? 1.2 : 1}
                    strokeDasharray={band === 0 ? undefined : "4 4"}
                  />
                  <text
                    x={PAD_LEFT - 8}
                    y={y + 4}
                    textAnchor="end"
                    fill="#4B5565"
                    fontSize="11"
                    fontFamily="var(--font-jetbrains-mono), monospace"
                  >
                    {band.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Area tint & connecting line */}
            {areaPath ? (
              <path d={areaPath} fill="#0F5C5C" fillOpacity={0.07} />
            ) : null}

            {coordinates.length >= 2 ? (
              <polyline
                fill="none"
                stroke="#0F5C5C"
                strokeWidth={2.25}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={polylinePoints}
              />
            ) : null}

            {/* Single-point subtle horizontal baseline guide */}
            {coordinates.length === 1 ? (
              <line
                x1={PAD_LEFT}
                y1={coordinates[0].y}
                x2={SVG_WIDTH - PAD_RIGHT}
                y2={coordinates[0].y}
                stroke={
                  coordinates[0].point.isEstimatedBand ? "#B45309" : "#0F5C5C"
                }
                strokeOpacity={0.28}
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
            ) : null}

            {/* Data point markers & sparse X-axis labels */}
            {coordinates.map(({ point, x, y }, idx) => {
              const isSelected = activePoint?.attemptId === point.attemptId;
              const isEstimated = point.isEstimatedBand;
              const showLabel = shouldShowXAxisLabel(idx, coordinates.length);

              return (
                <g key={point.attemptId}>
                  {isSelected ? (
                    <circle
                      cx={x}
                      cy={y}
                      r={10}
                      fill={isEstimated ? "#FEF3C7" : "#CCFBF1"}
                      fillOpacity={0.8}
                    />
                  ) : null}

                  <circle
                    cx={x}
                    cy={y}
                    r={isSelected ? 6.5 : 5.5}
                    data-band-point={point.index}
                    data-band-type={isEstimated ? "estimated" : "official"}
                    fill={isEstimated ? "#FFFBEB" : "#0F5C5C"}
                    stroke={isEstimated ? "#B45309" : "#FFFFFF"}
                    strokeWidth={isEstimated ? 2.5 : 2}
                    className="cursor-pointer"
                    onClick={() => setSelectedAttemptId(point.attemptId)}
                  >
                    <title>
                      {`Lần ${point.index}: ${point.testTitle} — Band ${point.bandScore.toFixed(1)} (${isEstimated ? "Ước lượng" : "Chính thức"}, ${point.score}/${point.totalQuestions} câu)`}
                    </title>
                  </circle>

                  {showLabel ? (
                    <text
                      x={x}
                      y={SVG_HEIGHT - 10}
                      textAnchor="middle"
                      fill="#4B5565"
                      fontSize="11"
                      fontFamily="var(--font-jetbrains-mono), monospace"
                      data-xaxis-label={point.index}
                    >
                      #{point.index}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </svg>
        </div>

        {/* Selected point accessible summary */}
        {activePoint ? (
          <div
            data-testid="history-trend-selected-detail"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] px-3.5 py-2.5 text-xs tabular-nums"
          >
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold text-[#1A2230]">
                Lần #{activePoint.index}: {activePoint.testTitle}
              </p>
              <p className="text-[#4B5565]">
                Nộp lúc {activePoint.submittedAtFormatted} ·{" "}
                {activePoint.score}/{activePoint.totalQuestions} câu (
                {activePoint.accuracyPercent.toFixed(1)}%)
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Badge
                variant={activePoint.isEstimatedBand ? "amber" : "teal"}
              >
                {activePoint.isEstimatedBand ? "Ước lượng" : "Chính thức"}
              </Badge>
              <span className="font-serif text-lg font-bold text-[#0F5C5C]">
                Band {activePoint.bandScore.toFixed(1)}
              </span>
            </div>
          </div>
        ) : null}

        {/* Keyboard-accessible point selector pills */}
        <ul
          aria-label="Danh sách các mốc Band Score theo thứ tự thời gian"
          className="flex flex-wrap gap-1.5"
        >
          {points.map((pt) => {
            const isSelected = activePoint?.attemptId === pt.attemptId;
            return (
              <li key={pt.attemptId}>
                <button
                  type="button"
                  data-testid={`history-trend-point-${pt.index}`}
                  data-band-type={pt.isEstimatedBand ? "estimated" : "official"}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedAttemptId(pt.attemptId)}
                  className={cn(
                    "inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer tabular-nums",
                    isSelected
                      ? pt.isEstimatedBand
                        ? "border-[#B45309] bg-[#FEF6E6] text-[#9A5B0B]"
                        : "border-[#0F5C5C] bg-[#ECF4F3] text-[#0F5C5C]"
                      : "border-[#E4E2DC] bg-white text-[#4B5565] hover:bg-[#F7F6F2] hover:text-[#1A2230]",
                  )}
                >
                  <span>#{pt.index}</span>
                  <span>·</span>
                  <span>{pt.bandScore.toFixed(1)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}