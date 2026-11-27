import { NextResponse } from "next/server";
import { IELTS_READING_JSON_TEMPLATE } from "@/lib/test-template";

export async function GET() {
  const jsonText = JSON.stringify(IELTS_READING_JSON_TEMPLATE, null, 2);
  return new NextResponse(jsonText, {
    status: 200,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="ielts-reading-template.json"',
      "Cache-Control": "no-store",
    },
  });
}
