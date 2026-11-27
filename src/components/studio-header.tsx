"use client";

import { BookOpen, FileUp, History, Layers } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export function StudioHeader() {
  const pathname = usePathname();
  const isLibraryActive = pathname === "/" || pathname.startsWith("/practice");
  const isHistoryActive =
    pathname === "/history" || pathname.startsWith("/history/");
  const isImportActive = pathname === "/import";

  return (
    <header className="sticky top-0 z-30 border-b border-[#E4E2DC] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-1.5 px-3 py-2 sm:gap-3 sm:px-6 sm:py-3 lg:px-8">
        <Link
          href="/"
          className="flex min-w-0 items-center gap-2.5 text-[#1A2230] transition-opacity hover:opacity-85"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F5C5C] text-white shadow-xs">
            <BookOpen className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight sm:text-base">
              IELTS Reading Studio
            </span>
            <span className="hidden text-[11px] font-medium text-[#4B5565] sm:block">
              CD-IELTS Academic Reading Desk
            </span>
          </span>
        </Link>

        <nav
          aria-label="Điều hướng chính"
          className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        >
          <Link
            href="/"
            data-testid="nav-library-link"
            aria-current={isLibraryActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 sm:py-2 sm:text-sm",
              isLibraryActive
                ? "border-[#B8D8D6] bg-[#ECF4F3] text-[#0F5C5C]"
                : "border-transparent text-[#4B5565] hover:border-[#E4E2DC] hover:bg-[#F7F6F2] hover:text-[#1A2230]",
            )}
          >
            <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Kho đề</span>
          </Link>

          <Link
            href="/history"
            data-testid="nav-history-link"
            aria-current={isHistoryActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 sm:py-2 sm:text-sm",
              isHistoryActive
                ? "border-[#B8D8D6] bg-[#ECF4F3] text-[#0F5C5C]"
                : "border-transparent text-[#4B5565] hover:border-[#E4E2DC] hover:bg-[#F7F6F2] hover:text-[#1A2230]",
            )}
          >
            <History className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Lịch sử</span>
          </Link>

          <Link
            href="/import"
            data-testid="nav-import-link"
            aria-current={isImportActive ? "page" : undefined}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors sm:px-3 sm:py-2 sm:text-sm",
              isImportActive
                ? "border-[#0F5C5C] bg-[#0F5C5C] text-white"
                : "border-[#D5D1C7] bg-white text-[#1A2230] hover:bg-[#F7F6F2]",
            )}
          >
            <FileUp className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Nạp đề JSON</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
