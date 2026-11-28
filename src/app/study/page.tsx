import type { Metadata } from "next";
import { StudyBuilderClient } from "@/components/study/study-builder-client";
import { getStudyCatalogFromDb } from "@/lib/study-service";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chế độ Luyện tập Độc lập",
};

export default async function StudyBuilderPage() {
  const catalog = await getStudyCatalogFromDb();
  return <StudyBuilderClient catalog={catalog} />;
}