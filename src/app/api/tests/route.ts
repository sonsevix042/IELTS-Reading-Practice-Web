import { NextRequest, NextResponse } from "next/server";
import {
  listTestsFromDb,
  parseListTestsSearchParams,
} from "@/lib/test-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const parsed = parseListTestsSearchParams(request.nextUrl.searchParams);
  if (!parsed.ok) {
    return NextResponse.json(
      {
        error: "Tham số truy vấn không hợp lệ.",
        details: parsed.errors,
      },
      { status: 400 },
    );
  }

  const data = await listTestsFromDb(parsed.query);
  return NextResponse.json(data, { status: 200 });
}
