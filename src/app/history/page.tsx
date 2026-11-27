import type { Metadata } from "next";
import { HistoryDashboardClient } from "@/components/history/history-dashboard-client";
import {
  listHistoryAttemptsFromDb,
  parseListAttemptsSearchParams,
} from "@/lib/attempt-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Lịch sử làm bài & Tiến độ",
};

interface HistoryPageProps {
  searchParams: Promise<{
    mode?: string | string[];
    q?: string | string[];
    sort?: string | string[];
  }>;
}

function firstParam(val: string | string[] | undefined): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export default async function HistoryPage({ searchParams }: HistoryPageProps) {
  const resolved = await searchParams;
  const params = new URLSearchParams();

  const rawMode = firstParam(resolved?.mode);
  const rawQ = firstParam(resolved?.q);
  const rawSort = firstParam(resolved?.sort);

  if (rawMode !== undefined) params.set("mode", rawMode);
  if (rawQ !== undefined) params.set("q", rawQ);
  if (rawSort !== undefined) params.set("sort", rawSort);

  const parsed = parseListAttemptsSearchParams(params);
  const initialQuery = parsed.ok
    ? parsed.query
    : { mode: "ALL" as const, q: "", sort: "newest" as const };

  const data = await listHistoryAttemptsFromDb({
    mode: "ALL",
    q: "",
    sort: "newest",
  });

  return (
    <HistoryDashboardClient
      initialAttempts={data.attempts}
      initialAnalytics={data.analytics}
      initialMode={initialQuery.mode}
      initialQ={initialQuery.q}
      initialSort={initialQuery.sort}
    />
  );
}