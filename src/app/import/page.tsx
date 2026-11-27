import type { Metadata } from "next";
import { JsonImportClient } from "@/components/json-import-client";

export const metadata: Metadata = {
  title: "Nạp đề JSON",
  description:
    "Tải tệp JSON đề IELTS Reading lên hệ thống, kiểm định cấu trúc và dẫn chứng trước khi lưu vào kho đề.",
};

export default function ImportPage() {
  return <JsonImportClient />;
}
