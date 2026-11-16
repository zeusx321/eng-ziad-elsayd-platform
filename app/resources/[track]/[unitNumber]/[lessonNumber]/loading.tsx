import React from "react";

export default function LessonKitLoading() {
  return (
    <div className="min-h-screen bg-[#0B101B] text-[#F0FDF4] font-sans selection:bg-[#2ECE95]/30 selection:text-white">
      <main className="pt-28 sm:pt-32 pb-24 max-w-6xl mx-auto px-5 sm:px-8 animate-pulse space-y-8">
        {/* Breadcrumb Skeleton */}
        <div className="flex items-center gap-2 mb-6">
          <div className="h-4 w-12 bg-white/10 rounded" />
          <div className="h-4 w-4 bg-white/5 rounded" />
          <div className="h-4 w-16 bg-white/10 rounded" />
          <div className="h-4 w-4 bg-white/5 rounded" />
          <div className="h-4 w-28 bg-white/10 rounded" />
        </div>

        {/* Hero Card Skeleton */}
        <div className="h-56 rounded-3xl bg-[#111727] border border-white/10 p-8 space-y-4">
          <div className="flex gap-2">
            <div className="h-7 w-20 bg-white/10 rounded-full" />
            <div className="h-7 w-28 bg-white/5 rounded-full" />
            <div className="h-7 w-32 bg-white/5 rounded-full" />
          </div>
          <div className="h-10 w-2/3 bg-white/10 rounded-xl" />
          <div className="h-4 w-full bg-white/5 rounded" />
        </div>

        {/* Video Skeletons */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-3xl bg-[#111727] border border-white/10 p-6 space-y-4">
            <div className="h-6 w-40 bg-white/10 rounded" />
            <div className="w-full aspect-video rounded-2xl bg-[#070A11] border border-white/5" />
          </div>
          <div className="rounded-3xl bg-[#111727] border border-white/10 p-6 space-y-4">
            <div className="h-6 w-40 bg-white/10 rounded" />
            <div className="w-full aspect-video rounded-2xl bg-[#070A11] border border-white/5" />
          </div>
        </div>

        {/* Resource Cards Skeletons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-60 rounded-3xl bg-[#111727] border border-white/10 p-6" />
          <div className="h-60 rounded-3xl bg-[#111727] border border-white/10 p-6" />
        </div>

        {/* Assessment Cards Skeletons */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-64 rounded-3xl bg-[#111727] border border-white/10 p-6" />
          <div className="h-64 rounded-3xl bg-[#111727] border border-white/10 p-6" />
        </div>
      </main>
    </div>
  );
}

