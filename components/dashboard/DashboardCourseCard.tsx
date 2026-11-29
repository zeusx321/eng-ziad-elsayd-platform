import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  BookOpen,
  Play,
  Unlock,
  CheckCircle2,
  Calendar,
  ArrowLeft,
} from "lucide-react";
import type { DashboardCourseAccessCard } from "@/types";
import { gradeLabels, trackLabels } from "@/constants";

interface DashboardCourseCardProps {
  card: DashboardCourseAccessCard;
  compact?: boolean;
}

export function DashboardCourseCard({
  card,
  compact = false,
}: DashboardCourseCardProps) {
  const trackLabel =
    (trackLabels as Record<string, string>)[card.track] || card.track;
  const gradeLabel =
    (gradeLabels as Record<string, string>)[card.grade] || card.grade;

  const primaryUnit = card.units.length === 1 ? card.units[0] : null;
  const rawUnitTitle = primaryUnit?.title?.trim() || "";
  const formattedUnitName = primaryUnit
    ? rawUnitTitle.startsWith("الوحدة") ||
      rawUnitTitle.toLowerCase().startsWith("unit")
      ? rawUnitTitle
      : `الوحدة ${primaryUnit.position}: ${rawUnitTitle}`
    : null;
  const cardHeading = formattedUnitName || card.courseTitle;

  const isFree = card.accessType === "free_unit";
  const isFullTerm = card.accessType === "full_term";

  const formattedExpiry = card.expiresAt
    ? new Date(card.expiresAt).toLocaleDateString("ar-EG", {
        year: "numeric",
        month: "short",
        day: "numeric",
      })
    : null;

  return (
    <article className="rounded-2xl bg-[#111727] border border-white/10 hover:border-primary/40 transition-all duration-200 p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xl">
      <div className="flex flex-col gap-4">
        {/* Top Badges */}
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/5 border border-white/10 text-white/85">
              {trackLabel}
            </span>
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/5 border border-white/10 text-white/65">
              {gradeLabel}
            </span>
          </div>

          {isFree ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
              <Unlock className="w-3 h-3" />
              <span>وحدة مجانية</span>
            </span>
          ) : isFullTerm ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/15 text-primary border border-primary/30">
              <CheckCircle2 className="w-3 h-3" />
              <span>{card.planLabel}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
              <CheckCircle2 className="w-3 h-3" />
              <span>{card.planLabel}</span>
            </span>
          )}
        </div>

        {/* Course Title */}
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0 mt-0.5">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug break-words">
              {cardHeading}
            </h3>
            {formattedExpiry && !isFree && (
              <p className="text-xs text-white/50 flex items-center gap-1.5 mt-1">
                <Calendar className="w-3.5 h-3.5 text-primary/70" />
                <span>ساري حتى {formattedExpiry}</span>
              </p>
            )}
          </div>
        </div>

        {/* Overall Real Progress */}
        <div className="p-3.5 rounded-xl bg-[#0D1322] border border-white/5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-white/70 font-medium">
              الدروس المكتملة ({card.completedLessonsCount} من{" "}
              {card.totalLessonsCount})
            </span>
            <span className="font-bold text-primary">
              {card.progressPercent}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${card.progressPercent}%` }}
            />
          </div>
        </div>

        {/* Units Breakdown */}
        {!compact && card.units.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-white/60">
              {card.units.length > 1 ? "الوحدات المتاحة في الاشتراك:" : "تفاصيل الوحدة:"}
            </div>
            <div className="space-y-2">
              {card.units.map((unit) => (
                <div
                  key={unit.sectionId}
                  className="p-3 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                >
                  {unit.thumbnailUrl ? (
                    <div className="relative w-full sm:w-32 aspect-video shrink-0 rounded-lg bg-black/25 border border-white/10 overflow-hidden">
                      <Image
                        src={unit.thumbnailUrl}
                        alt={unit.title}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 100vw, 128px"
                        className="object-contain"
                      />
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-white">
                        الوحدة {unit.position}: {unit.title}
                      </span>
                      {unit.isFree && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 font-semibold">
                          مجانية
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-white/55">
                      {unit.completedLessonsCount} من {unit.totalLessonsCount} دروس مكتملة ({unit.progressPercent}%)
                    </div>
                    {unit.enrolledAt && (
                      <div className="text-[10px] text-white/40">
                        Enrolled {new Date(unit.enrolledAt).toLocaleDateString("en", { year: "numeric", month: "short", day: "numeric" })}
                      </div>
                    )}
                  </div>

                  {unit.nextLessonHref && (
                    <Link
                      href={unit.nextLessonHref}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-primary/15 border border-white/10 hover:border-primary/40 text-xs font-semibold text-white/85 hover:text-primary transition-colors shrink-0"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>فتح الوحدة</span>
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Continue Learning Action */}
      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3 flex-wrap">
        {card.continueHref ? (
          <Link
            href={card.continueHref}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-[#28b885] text-[#0B101B] font-bold text-xs sm:text-sm transition-all shadow-[0_0_20px_rgba(46,206,149,0.2)] active:scale-[0.99]"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>متابعة التعلم</span>
          </Link>
        ) : null}

        <Link
          href={`/courses/${card.courseSlug}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/60 hover:text-primary transition-colors"
        >
          <span>صفحة الكورس</span>
          <ArrowLeft className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
