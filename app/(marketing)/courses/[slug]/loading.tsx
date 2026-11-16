import React from "react";

export default function CourseLoading() {
  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0B101B] text-[#F0FDF4] font-sans overflow-x-hidden selection:bg-[#2ECE95]/30 selection:text-white"
    >
      <main className="pt-28 sm:pt-32 pb-24 max-w-7xl mx-auto px-5 sm:px-8 lg:px-10 animate-pulse">
        {/* Breadcrumb Skeleton */}
        <div className="flex items-center gap-2 mb-8">
          <div className="h-4 w-14 bg-white/10 rounded-md" />
          <div className="h-4 w-4 bg-white/5 rounded-md" />
          <div className="h-4 w-16 bg-white/10 rounded-md" />
          <div className="h-4 w-4 bg-white/5 rounded-md" />
          <div className="h-4 w-32 bg-white/10 rounded-md" />
        </div>

        {/* Hero Section Skeleton */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center mb-16">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex gap-2">
              <div className="h-7 w-24 bg-white/10 rounded-full" />
              <div className="h-7 w-20 bg-white/5 rounded-full" />
            </div>
            <div className="h-10 w-3/4 bg-white/10 rounded-xl" />
            <div className="h-5 w-full bg-white/5 rounded-lg" />
            <div className="h-5 w-2/3 bg-white/5 rounded-lg" />

            <div className="flex gap-6 pt-4 border-t border-white/5">
              <div className="h-12 w-32 bg-white/10 rounded-xl" />
              <div className="h-12 w-32 bg-white/10 rounded-xl" />
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="w-full aspect-[4/3] rounded-3xl bg-[#111727] border border-white/10" />
          </div>
        </div>

        {/* Main Content & Sidebar Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Column */}
          <div className="lg:col-span-8 space-y-8">
            <div className="h-64 rounded-3xl bg-[#111727] border border-white/10 p-8" />
            <div className="h-80 rounded-3xl bg-[#111727] border border-white/10 p-8" />
            <div className="h-56 rounded-3xl bg-[#111727] border border-white/10 p-8" />
          </div>

          {/* Sticky Sidebar */}
          <div className="lg:col-span-4">
            <div className="h-96 rounded-3xl bg-[#111727] border border-white/10 p-7" />
          </div>
        </div>
      </main>
    </div>
  );
}

