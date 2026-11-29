'use client'

import React from 'react'
import Link from 'next/link'
import { AdminCourseOption } from '@/types'
import { gradeLabels, trackLabels } from '@/constants'
import { BookOpen, CheckCircle2, GraduationCap } from 'lucide-react'

interface CourseSelectorProps {
  courses: AdminCourseOption[]
  selectedCourseId: string | null
}

function getTrackDisplay(track: string): string {
  const normalized = track?.trim().toLowerCase()
  if (normalized === 'general') {
    return `${(trackLabels as Record<string, string>).general || 'عام عربي'} (General)`
  }
  if (normalized === 'languages') {
    return `${(trackLabels as Record<string, string>).languages || 'لغات'} (Languages)`
  }
  return track
}

export function CourseSelector({
  courses,
  selectedCourseId,
}: CourseSelectorProps) {
  return (
    <section
      aria-labelledby="select-course-heading"
      className="p-5 sm:p-6 rounded-2xl bg-[#111727] border border-white/10 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/30 text-primary text-xs font-black flex items-center justify-center">
            1
          </span>
          <div>
            <h2
              id="select-course-heading"
              className="text-sm sm:text-base font-bold text-white"
            >
              اختيار الكورس
            </h2>
            <p className="text-xs text-white/50">
              حدد المسار والكورس المطلوب عرض وحداته الدراسية
            </p>
          </div>
        </div>

        <span className="text-xs text-white/50 font-medium">
          {courses.length} {courses.length === 1 ? 'كورس' : 'كورسات'}
        </span>
      </div>

      {courses.length === 0 ? (
        <div className="p-8 rounded-xl bg-white/[0.02] border border-white/10 text-center flex flex-col items-center gap-2">
          <BookOpen className="w-6 h-6 text-white/40" />
          <p className="text-sm font-semibold text-white">
            لا توجد كورسات مسجلة حالياً
          </p>
          <Link
            href="/admin/courses/new"
            className="text-xs font-bold text-primary hover:underline"
          >
            إضافة كورس جديد
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {courses.map((course) => {
            const isSelected = course.id === selectedCourseId
            const gradeText = course.grade
              ? (gradeLabels as Record<string, string>)[course.grade] ||
                course.grade
              : null
            const trackText = getTrackDisplay(course.track)

            return (
              <Link
                key={course.id}
                href={`/admin/lessons?course=${course.id}`}
                scroll={false}
                aria-current={isSelected ? 'true' : undefined}
                className={`group p-4 sm:p-5 rounded-xl border transition-all flex flex-col justify-between gap-3 text-right ${
                  isSelected
                    ? 'bg-primary/10 border-primary/60 shadow-[0_0_20px_rgba(46,206,149,0.12)]'
                    : 'bg-white/[0.02] border-white/10 hover:border-white/25 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-primary text-[#0B101B] border-primary'
                          : 'bg-white/5 text-primary border-white/10 group-hover:border-primary/40'
                      }`}
                    >
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                        {course.title}
                      </h3>
                    </div>
                  </div>

                  {isSelected && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/20 border border-primary/40 text-primary text-[11px] font-bold shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>محدد</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-[11px] font-semibold text-white/85">
                    {trackText}
                  </span>
                  {gradeText && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-[11px] font-medium text-white/75">
                      <GraduationCap className="w-3 h-3 text-primary" />
                      <span>{gradeText}</span>
                    </span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${
                      course.is_published
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/25'
                    }`}
                  >
                    {course.is_published ? 'منشور' : 'مسودة'}
                  </span>
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}
