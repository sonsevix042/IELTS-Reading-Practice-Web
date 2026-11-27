import { ArrowLeft, SearchX } from "lucide-react";
import Link from "next/link";
import { StudioFooter } from "@/components/studio-chrome";
import { StudioHeader } from "@/components/studio-header";
import { buttonVariants } from "@/components/ui/button";

export default function PracticeNotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-[#F7F6F2] text-[#1A2230]">
      <StudioHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 outline-none">
        <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
          <div className="rounded-2xl border border-[#E4E2DC] bg-white p-8 shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#F8ECEE] text-[#8C2D38]">
              <SearchX className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-[#1A2230]">
              Không tìm thấy đề thi yêu cầu
            </h1>
            <p className="mt-2 text-sm text-[#4B5565]">
              Mã định danh đề thi (slug) không tồn tại hoặc đã bị gỡ khỏi kho đề.
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className={buttonVariants({ variant: "primary", size: "md" })}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Quay lại Kho đề</span>
              </Link>
            </div>
          </div>
        </div>
      </main>
      <StudioFooter />
    </div>
  );
}
