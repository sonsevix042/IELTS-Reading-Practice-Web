"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { StudioHeader } from "./studio-header";

interface StudioChromeLayoutContextValue {
  fullViewportMode: boolean;
  setFullViewportMode: (enabled: boolean) => void;
}

const StudioChromeLayoutContext =
  createContext<StudioChromeLayoutContextValue>({
    fullViewportMode: false,
    setFullViewportMode: () => {},
  });

export function useStudioChromeLayout(): StudioChromeLayoutContextValue {
  return useContext(StudioChromeLayoutContext);
}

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
  const isPracticeRoute =
    (pathname?.startsWith("/practice/") ||
      pathname?.startsWith("/study/session")) ??
    false;
  const [fullViewportMode, setFullViewportMode] = useState(false);
  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      setFullViewportMode(false);
    }
  }, [pathname]);

  const contextValue = useMemo(
    () => ({ fullViewportMode, setFullViewportMode }),
    [fullViewportMode],
  );

  if (isPracticeRoute) {
    return <>{children}</>;
  }

  return (
    <StudioChromeLayoutContext.Provider value={contextValue}>
      <div
        data-studio-layout={fullViewportMode ? "full-viewport" : "document"}
        className={
          fullViewportMode
            ? "flex h-dvh flex-col overflow-hidden"
            : "flex min-h-dvh flex-1 flex-col"
        }
      >
        <StudioHeader />
        <main
          id="main-content"
          tabIndex={-1}
          className={
            fullViewportMode
              ? "flex min-h-0 flex-1 flex-col overflow-hidden outline-none"
              : "flex-1 outline-none"
          }
        >
          {children}
        </main>
        {!fullViewportMode ? <StudioFooter /> : null}
      </div>
    </StudioChromeLayoutContext.Provider>
  );
}