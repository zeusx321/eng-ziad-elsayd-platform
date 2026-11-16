import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import { CourseForm } from '@/components/admin/CourseForm'
import { PlusCircle, ArrowRight } from 'lucide-react'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'إضافة كورس جديد | لوحة الإدارة',
  description: 'إضافة مقرر دراسي جديد لمنصة م. زياد السيد لتعليم البرمجة.',
}

export default async function NewCoursePage() {
  await requireAdmin()

  return (
    <div className="flex flex-col gap-6 pb-12">
      {/* ── Breadcrumb & Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Link href="/admin" className="hover:text-primary transition-colors">
              لوحة الإدارة
            </Link>
            <span>/</span>
            <Link href="/admin/courses" className="hover:text-primary transition-colors">
              الكورسات
            </Link>
            <span>/</span>
            <span className="text-white/80">إضافة كورس</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <PlusCircle className="w-7 h-7 text-primary" />
            <span>إضافة كورس جديد</span>
          </h1>
          <p className="text-xs sm:text-sm text-white/60">
            قم بإدخال بيانات الكورس الجديد وتحديد المرحلة والمسار والسعر وحالة النشر.
          </p>
        </div>

        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white/70 hover:text-white text-xs font-medium transition-colors"
        >
          <ArrowRight className="w-3.5 h-3.5" />
          <span>العودة لقائمة الكورسات</span>
        </Link>
      </div>

      {/* ── Form ── */}
      <CourseForm isEditing={false} />
    </div>
  )
}
