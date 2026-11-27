import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResultOverviewClient } from "@/components/result/result-overview-client";
import { getAttemptResultById } from "@/lib/attempt-service";

export const dynamic = "force-dynamic";

interface ResultPageProps {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ view?: string | string[] }>;
}

export async function generateMetadata({
  params,
}: ResultPageProps): Promise<Metadata> {
  const { attemptId } = await params;
  const result = await getAttemptResultById(attemptId);
  if (!result) {
    return { title: "Không tìm thấy kết quả bài thi" };
  }
  return {
    title: `Kết quả: ${result.testTitle} (Band ${result.bandScore.toFixed(1)})`,
  };
}

export default async function ResultOverviewPage({
  params,
  searchParams,
}: ResultPageProps) {
  const [{ attemptId }, resolvedSearchParams] = await Promise.all([
    params,
    searchParams,
  ]);
  const result = await getAttemptResultById(attemptId);

  if (!result) {
    notFound();
  }

  const rawView = Array.isArray(resolvedSearchParams?.view)
    ? resolvedSearchParams.view[0]
    : resolvedSearchParams?.view;
  const initialViewMode = rawView === "review" ? "review" : "overview";

  return (
    <ResultOverviewClient
      result={result}
      initialViewMode={initialViewMode}
    />
  );
}
