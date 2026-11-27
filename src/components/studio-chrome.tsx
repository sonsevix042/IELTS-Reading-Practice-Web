"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { StudioHeader } from "./studio-header";

export function StudioFooter() {
  return (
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
  );
}

export function StudioChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPracticeRoute = pathname?.startsWith("/practice/") ?? false;

  if (isPracticeRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <StudioHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>
      <StudioFooter />
    </>
  );
}