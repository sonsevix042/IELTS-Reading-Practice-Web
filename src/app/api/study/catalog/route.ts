import { NextResponse } from "next/server";
import { getStudyCatalogFromDb } from "@/lib/study-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const catalog = await getStudyCatalogFromDb();
  return NextResponse.json(catalog, { status: 200 });
}