'use client'

import React from 'react'
import Link from 'next/link'
import { AdminCourseOption, AdminCourseSection } from '@/types'
import { FolderOpen, Lock, Unlock, Video } from 'lucide-react'

interface UnitSelectorProps {
  course: AdminCourseOption
  sections: AdminCourseSection[]
  selectedSectionId: string | null
}

export function UnitSelector({
  course,
  sections,
  selectedSectionId,
}: UnitSelectorProps) {
  return (
    <section
      aria-labelledby="select-unit-heading"
      className="p-5 sm:p-6 rounded-2xl bg-[#111727] border border-white/10 flex flex-col gap-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/30 text-primary text-xs font-black flex items-center justify-center">
            2
          </span>
          <div>
            <h2
              id="select-unit-heading"
              className="text-sm sm:text-base font-bold text-white"
            >
              اختيار الوحدة الدراسية
            </h2>
            <p className="text-xs text-white/50 truncate max-w-xl">
              الوحدات المسجلة لكورس: <span className="text-white/80 font-medium">{course.title}</span>
            </p>
          </div>
        </div>

        <span className="text-xs text-white/50 font-medium">
          {sections.length} {sections.length === 1 ? 'وحدة' : 'وحدات'}
        </span>
      </div>

      {sections.length === 0 ? (
        <div className="p-8 rounded-xl bg-white/[0.02] border border-white/10 text-center flex flex-col items-center gap-2">
          <FolderOpen className="w-6 h-6 text-white/40" />
          <p className="text-sm font-semibold text-white">
            لا توجد وحدات مسجلة لهذا الكورس حالياً
          </p>
          <p className="text-xs text-white/50">
            يجب وجود وحدة واحدة على الأقل في جدول الوحدات (course_sections) قبل إضافة الدروس.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {sections.map((section) => {
            const isSelected = section.id === selectedSectionId

            return (
              <Link
                key={section.id}
                href={`/admin/lessons?course=${course.id}&unit=${section.id}`}
                scroll={false}
                aria-current={isSelected ? 'true' : undefined}
                className={`group p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 text-right ${
                  isSelected
                    ? 'bg-primary/10 border-primary/60 shadow-[0_0_20px_rgba(46,206,149,0.12)]'
                    : 'bg-white/[0.02] border-white/10 hover:border-white/25 hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                      isSelected
                        ? 'bg-primary text-[#0B101B] border-primary'
                        : 'bg-white/5 text-primary border-white/10'
                    }`}
                  >
                    الوحدة {section.position}
                  </span>

                  {section.is_free ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[11px] font-semibold">
                      <Unlock className="w-3 h-3" />
                      <span>مجانية</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-300 text-[11px] font-semibold">
                      <Lock className="w-3 h-3" />
                      <span>مدفوعة</span>
                    </span>
                  )}
                </div>

                <h3 className="text-sm font-bold text-white leading-snug line-clamp-2">
                  {section.title}
                </h3>

                <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs text-white/60">
                  <span className="inline-flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-primary" />
                    <span>
                      {section.lessons_count}{' '}
                      {section.lessons_count === 1 ? 'درس' : 'دروس'}
                    </span>
                  </span>

                  <span
                    className={`text-[11px] font-semibold ${
                      isSelected
                        ? 'text-primary'
                        : 'text-white/40 group-hover:text-white/80'
                    }`}
                  >
                    {isSelected ? 'محددة ✓' : 'عرض الدروس ←'}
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
