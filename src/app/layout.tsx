import type { Metadata } from "next";
import { JetBrains_Mono, Newsreader, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { StudioHeader } from "@/components/studio-header";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin", "vietnamese"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin", "vietnamese"],
  variable: "--font-newsreader",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Kho đề IELTS Reading | IELTS Reading Studio",
    template: "%s | IELTS Reading Studio",
  },
  description:
    "Nền tảng luyện đề IELTS Academic Reading mô phỏng giao diện thi máy tính (CD-IELTS) với kho đề chuẩn hóa và trình nạp đề JSON.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${plusJakarta.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-dvh flex-col bg-[#F7F6F2] text-[#1A2230]">
        <a
          href="#main-content"
          className="visually-hidden fixed left-4 top-3 z-50 rounded-md bg-[#0F5C5C] px-3 py-2 text-sm font-medium text-white shadow-sm"
        >
          Chuyển tới nội dung chính
        </a>
        <StudioHeader />
        <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
          {children}
        </main>
        <footer className="border-t border-[#E4E2DC] bg-white/70">
          <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-[#4B5565] sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <p className="font-medium text-[#1A2230]">
              IELTS Reading Studio · Focused Academic Desk
            </p>
            <p>
              Chuẩn hóa đề thi học thuật CD-IELTS &amp; kiểm duyệt toàn vẹn dẫn chứng
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
