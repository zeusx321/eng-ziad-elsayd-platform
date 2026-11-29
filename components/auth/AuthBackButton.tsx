"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";

function hasSafePreviousPage(): boolean {
  if (typeof window === "undefined") return false;
  if (window.history.length <= 1) return false;

  if (document.referrer) {
    try {
      const referrerOrigin = new URL(document.referrer).origin;
      if (
        referrerOrigin !== window.location.origin &&
        window.history.length <= 2
      ) {
        return false;
      }
    } catch {
      return false;
    }
  }

  return true;
}

export function AuthBackButton() {
  const router = useRouter();

  const handleBack = useCallback(() => {
    if (hasSafePreviousPage()) {
      router.back();
      return;
    }
    router.push("/");
  }, [router]);

  return (
    <button
      type="button"
      onClick={handleBack}
      className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-zinc-400 hover:text-white transition-colors duration-200 group cursor-pointer"
    >
      <ChevronLeft className="w-4 h-4 text-zinc-400 group-hover:text-white group-hover:-translate-x-0.5 transition-transform" />
      <span>رجوع</span>
    </button>
  );
}
