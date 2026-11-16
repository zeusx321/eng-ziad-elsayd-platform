'use client'

import React, { useState, useMemo, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Course } from '@/types'
import { gradeLabels, trackLabels } from '@/constants'
import {
  Search,
  ExternalLink,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  X,
  AlertTriangle,
} from 'lucide-react'
import {
  toggleCoursePublishAction,
  deleteCourseAction,
} from '@/lib/actions/admin-courses'

interface CoursesManagementClientProps {
  initialCourses: Course[]
}

export function CoursesManagementClient({
  initialCourses,
}: CoursesManagementClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Filters state
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedGrade, setSelectedGrade] = useState<string>('all')
  const [selectedTrack, setSelectedTrack] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')

  // Action status state
  const [actionError, setActionError] = useState<string | null>(null)
  const [actionSuccess, setActionSuccess] = useState<string | null>(null)
  const [loadingCourseId, setLoadingCourseId] = useState<string | null>(null)

  // Delete modal state
  const [courseToDelete, setCourseToDelete] = useState<Course | null>(null)

  const filteredCourses = useMemo(() => {
    return initialCourses.filter((course) => {
      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim()
        const matchesTitle = course.title?.toLowerCase().includes(term)
        const matchesDesc = course.description?.toLowerCase().includes(term)
        const matchesSlug = course.slug?.toLowerCase().includes(term)
        if (!matchesTitle && !matchesDesc && !matchesSlug) return false
      }

      // Grade
      if (selectedGrade !== 'all' && course.grade !== selectedGrade) {
        return false
      }

      // Track
      if (selectedTrack !== 'all' && course.track !== selectedTrack) {
        return false
      }

      // Status (is_published)
      if (selectedStatus !== 'all') {
        const isPublished = (course as any).is_published
        if (selectedStatus === 'published' && !isPublished) return false
        if (selectedStatus === 'draft' && isPublished) return false
      }

      return true
    })
  }, [initialCourses, searchTerm, selectedGrade, selectedTrack, selectedStatus])

  // Handle Toggle Publish
  const handleTogglePublish = (course: Course) => {
    const isPublished = Boolean((course as any).is_published)
    setActionError(null)
    setActionSuccess(null)
    setLoadingCourseId(course.id)

    startTransition(async () => {
      try {
        const res = await toggleCoursePublishAction(course.id, isPublished)
        if (res.success) {
          setActionSuccess(
            isPublished
              ? `تم تحويل كورس "${course.title}" إلى مسودة`
              : `تم نشر كورس "${course.title}" بنجاح للطلاب`
          )
          router.refresh()
        } else {
          setActionError(res.error || 'حدث خطأ أثناء تغيير حالة النشر')
        }
      } catch (err: any) {
        setActionError(err?.message || 'حدث خطأ غير متوقع')
      } finally {
        setLoadingCourseId(null)
      }
    })
  }

  // Handle Confirm Delete
  const handleConfirmDelete = () => {
    if (!courseToDelete) return

    setActionError(null)
    setActionSuccess(null)
    setLoadingCourseId(courseToDelete.id)

    startTransition(async () => {
      try {
        const res = await deleteCourseAction(courseToDelete.id)
        if (res.success) {
          setActionSuccess(`تم حذف كورس "${courseToDelete.title}" بنجاح`)
          setCourseToDelete(null)
          router.refresh()
        } else {
          setActionError(res.error || 'فشل حذف الكورس')
        }
      } catch (err: any) {
        setActionError(err?.message || 'حدث خطأ غير متوقع')
      } finally {
        setLoadingCourseId(null)
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Toast Feedback */}
      {actionSuccess && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-medium">{actionSuccess}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="p-1 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="font-medium">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="p-1 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search, Filters & Add Course Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-white/40 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم الكورس أو الوصف أو المسار..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 text-sm focus:outline-hidden focus:border-primary/60 transition-colors"
          />
        </div>

        {/* Filter Dropdowns & Add Button */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Grade Filter */}
          <select
            value={selectedGrade}
            onChange={(e) => setSelectedGrade(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:outline-hidden focus:border-primary/60 cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل المراحل</option>
            {Object.entries(gradeLabels).map(([key, label]) => (
              <option key={key} value={key} className="bg-[#111727] text-white">
                {label}
              </option>
            ))}
          </select>

          {/* Track Filter */}
          <select
            value={selectedTrack}
            onChange={(e) => setSelectedTrack(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:outline-hidden focus:border-primary/60 cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل المسارات</option>
            {Object.entries(trackLabels).map(([key, label]) => (
              <option key={key} value={key} className="bg-[#111727] text-white">
                {label}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:outline-hidden focus:border-primary/60 cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل الحالات</option>
            <option value="published" className="bg-[#111727] text-white">منشور</option>
            <option value="draft" className="bg-[#111727] text-white">مسودة</option>
          </select>

          {(searchTerm || selectedGrade !== 'all' || selectedTrack !== 'all' || selectedStatus !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('')
                setSelectedGrade('all')
                setSelectedTrack('all')
                setSelectedStatus('all')
              }}
              className="text-xs text-primary hover:underline px-2"
            >
              إعادة تعيين
            </button>
          )}

          {/* Add Course Link */}
          <Link
            href="/admin/courses/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[#0B101B] font-bold text-xs hover:bg-primary/90 transition-all shadow-md shadow-primary/20 hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة كورس جديد</span>
          </Link>
        </div>
      </div>

      {/* Courses Table / Empty State */}
      {filteredCourses.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40 text-xl">
            🔍
          </div>
          <h3 className="text-base font-bold text-white">لا توجد كورسات مطابقة للبحث</h3>
          <p className="text-xs text-white/50 max-w-sm">
            جرب تعديل معايير البحث أو الفلتر أو أضف كورساً جديداً للمنصة.
          </p>
          <Link
            href="/admin/courses/new"
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary hover:bg-primary/20 text-xs font-bold transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أول كورس الآن</span>
          </Link>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                  <th className="py-4 px-5 font-semibold">الكورس</th>
                  <th className="py-4 px-4 font-semibold">المرحلة</th>
                  <th className="py-4 px-4 font-semibold">المسار</th>
                  <th className="py-4 px-4 font-semibold">السعر</th>
                  <th className="py-4 px-4 font-semibold">حالة النشر</th>
                  <th className="py-4 px-5 font-semibold text-center">إجراءات الإدارة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredCourses.map((course) => {
                  const gradeText =
                    (gradeLabels as Record<string, string>)[course.grade] || course.grade
                  const trackText =
                    (trackLabels as Record<string, string>)[course.track] || course.track
                  const priceText =
                    typeof course.price === 'number'
                      ? course.price.toLocaleString('ar-EG')
                      : course.price
                  const isPublished = Boolean((course as any).is_published)
                  const isActionLoading = loadingCourseId === course.id

                  return (
                    <tr
                      key={course.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      {/* Course Title & Details */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col gap-1 max-w-md">
                          <Link
                            href={`/admin/courses/${course.id}`}
                            className="font-bold text-white hover:text-primary transition-colors inline-block"
                          >
                            {course.title}
                          </Link>
                          {course.description && (
                            <span className="text-xs text-white/50 line-clamp-1">
                              {course.description}
                            </span>
                          )}
                          <span className="text-[11px] font-mono text-white/35">
                            slug: {course.slug}
                          </span>
                        </div>
                      </td>

                      {/* Grade */}
                      <td className="py-4 px-4 text-white/80 text-xs whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-medium">
                          {gradeText}
                        </span>
                      </td>

                      {/* Track */}
                      <td className="py-4 px-4 text-white/80 text-xs whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-medium">
                          {trackText}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="py-4 px-4 font-bold text-primary whitespace-nowrap">
                        {priceText} ج.م
                      </td>

                      {/* Publish Status Toggle */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(course)}
                          disabled={isActionLoading || isPending}
                          title={isPublished ? 'انقر للتحويل إلى مسودة' : 'انقر للنشر للطلاب'}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
                            isPublished
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                              : 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
                          }`}
                        >
                          {isActionLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isPublished ? (
                            <Eye className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>{isPublished ? 'منشور للطلاب' : 'مسودة'}</span>
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          {/* Edit / Manage Course */}
                          <Link
                            href={`/admin/courses/${course.id}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white/90 hover:text-white transition-all"
                            title="تعديل بيانات الكورس والخطط والدروس"
                          >
                            <Pencil className="w-3.5 h-3.5 text-primary" />
                            <span>تعديل وإدارة</span>
                          </Link>

                          {/* Preview in Main Website */}
                          <Link
                            href={`/courses/${course.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg border border-white/10 hover:border-primary/50 text-white/70 hover:text-primary transition-all"
                            title="معاينة في الموقع الرئيسي"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>

                          {/* Delete Course Button */}
                          <button
                            type="button"
                            onClick={() => setCourseToDelete(course)}
                            disabled={isActionLoading || isPending}
                            className="p-1.5 rounded-lg border border-rose-500/20 bg-rose-500/5 hover:bg-rose-500/15 text-rose-400 hover:text-rose-300 transition-all cursor-pointer"
                            title="حذف الكورس"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {courseToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-[#111727] border border-rose-500/30 p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <h3 className="text-base font-bold text-white">تأكيد حذف الكورس</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  هل أنت متأكد من رغبتك في حذف الكورس:
                  <span className="font-bold text-white block mt-1">"{courseToDelete.title}"</span>
                </p>
                <p className="text-[11px] text-amber-400 mt-2 bg-amber-500/10 p-2 rounded-lg border border-amber-500/20">
                  تنبيه: إذا كان الكورس مرتبطاً بخطط اشتراك أو دروس، قد يلزم حذف الخطط التابعة أولاً لضمان سلامة قاعدة البيانات.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setCourseToDelete(null)}
                disabled={isPending}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 hover:text-white text-xs font-semibold transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-lg shadow-rose-600/30 cursor-pointer"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>نعم، تأكيد الحذف</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
