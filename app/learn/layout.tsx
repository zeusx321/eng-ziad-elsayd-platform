import type { ReactNode } from "react";

export default function LearningLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#0B101B] text-[#F0FDF4]">
      <main className="mx-auto w-full max-w-[1600px] p-4 sm:p-6 lg:p-8">
        {children}
      </main>
    </div>
  );
}
