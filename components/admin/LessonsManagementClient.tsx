'use client'

import React, { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  AdminCourseOption,
  AdminCourseSection,
  AdminLessonItem,
} from '@/types'
import {
  deleteLessonAction,
  toggleLessonPublishAction,
} from '@/lib/actions/admin-lessons'
import { getLessonKitHref } from '@/lib/lessons/validation'
import { CourseSelector } from './lessons/CourseSelector'
import { UnitSelector } from './lessons/UnitSelector'
import { LessonFormModal } from './lessons/LessonFormModal'
import { DeleteLessonModal } from './lessons/DeleteLessonModal'
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react'

interface LessonsManagementClientProps {
  courses: AdminCourseOption[]
  selectedCourse: AdminCourseOption | null
  sections: AdminCourseSection[]
  selectedSection: AdminCourseSection | null
  lessons: AdminLessonItem[]
  initialError?: string | null
}

type ModalState =
  | { mode: 'create' }
  | { mode: 'edit'; lesson: AdminLessonItem }
  | null

export function LessonsManagementClient({
  courses,
  selectedCourse,
  sections,
  selectedSection,
  lessons,
  initialError,
}: LessonsManagementClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [searchTerm, setSearchTerm] = useState('')
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null)
  const [loadingLessonId, setLoadingLessonId] = useState<string | null>(null)

  const [modalState, setModalState] = useState<ModalState>(null)
  const [lessonToDelete, setLessonToDelete] = useState<AdminLessonItem | null>(
    null
  )
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const filteredLessons = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    if (!term) return lessons
    return lessons.filter((lesson) => {
      const inTitle = lesson.title.toLowerCase().includes(term)
      const inDesc = lesson.description?.toLowerCase().includes(term)
      const inNumber = String(lesson.lesson_number).includes(term)
      return inTitle || Boolean(inDesc) || inNumber
    })
  }, [lessons, searchTerm])

  const nextLessonNumber = useMemo(() => {
    const maxNum = lessons.reduce(
      (max, item) => Math.max(max, item.lesson_number || 0),
      0
    )
    return maxNum + 1
  }, [lessons])

  const handleOpenCreate = () => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setModalState({ mode: 'create' })
  }

  const handleOpenEdit = (lesson: AdminLessonItem) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setModalState({ mode: 'edit', lesson })
  }

  const handleTogglePublish = (lesson: AdminLessonItem) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setLoadingLessonId(lesson.id)

    startTransition(async () => {
      try {
        const res = await toggleLessonPublishAction(
          lesson.id,
          lesson.is_published
        )
        if (res.success) {
          setSuccessMsg(
            lesson.is_published
              ? `تم تحويل درس "${lesson.title}" إلى مسودة`
              : `تم نشر درس "${lesson.title}" بنجاح للطلاب`
          )
        } else {
          setErrorMsg(res.error || 'فشل تحديث حالة نشر الدرس')
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : 'حدث خطأ غير متوقع'
        )
      } finally {
        setLoadingLessonId(null)
      }
    })
  }

  const handleConfirmDelete = () => {
    if (!lessonToDelete) return
    setDeleteError(null)
    setErrorMsg(null)
    setSuccessMsg(null)

    startTransition(async () => {
      try {
        const res = await deleteLessonAction(lessonToDelete.id)
        if (res.success) {
          setSuccessMsg(`تم حذف درس "${lessonToDelete.title}" بنجاح`)
          setLessonToDelete(null)
        } else {
          setDeleteError(res.error || 'فشل حذف الدرس')
        }
      } catch (err) {
        setDeleteError(
          err instanceof Error ? err.message : 'حدث خطأ غير متوقع'
        )
      }
    })
  }

  const handleModalSuccess = (
    message: string,
    targetCourseId: string,
    targetSectionId: string
  ) => {
    setSuccessMsg(message)
    setErrorMsg(null)
    setModalState(null)

    if (
      targetCourseId !== selectedCourse?.id ||
      targetSectionId !== selectedSection?.id
    ) {
      router.push(
        `/admin/lessons?course=${targetCourseId}&unit=${targetSectionId}`,
        { scroll: false }
      )
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Feedback Banners */}
      {successMsg && (
        <div
          role="status"
          className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            aria-label="إغلاق الرسالة"
            className="p-1 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            aria-label="إغلاق التنبيه"
            className="p-1 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Step 1: Course Selection */}
      <CourseSelector
        courses={courses}
        selectedCourseId={selectedCourse?.id ?? null}
      />

      {/* Step 2: Unit Selection or Course Prompt */}
      {!selectedCourse ? (
        courses.length > 0 && (
          <div className="p-10 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center gap-2.5">
            <div className="w-11 h-11 rounded-full bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-white">
              اختر كورساً للمتابعة
            </h3>
            <p className="text-xs text-white/50 max-w-md">
              اضغط على أحد الكورسات أعلاه لعرض وحداته الدراسية وإدارة الدروس التابعة لكل وحدة.
            </p>
          </div>
        )
      ) : (
        <>
          <UnitSelector
            course={selectedCourse}
            sections={sections}
            selectedSectionId={selectedSection?.id ?? null}
          />

          {/* Step 3: Manage Lessons for Selected Unit */}
          {!selectedSection ? (
            sections.length > 0 && (
              <div className="p-10 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                  <Layers className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white">
                  اختر وحدة لعرض وإدارة دروسها
                </h3>
                <p className="text-xs text-white/50 max-w-md">
                  اختر إحدى الوحدات أعلاه لعرض قائمة الدروس الخاصة بها فقط، أو أضف درساً جديداً مباشرة.
                </p>
                <button
                  type="button"
                  onClick={handleOpenCreate}
                  className="mt-1 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[#0B101B] font-bold text-xs hover:bg-primary/90 transition-all shadow-md shadow-primary/20 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة درس جديد</span>
                </button>
              </div>
            )
          ) : (
            <section
              aria-labelledby="manage-lessons-heading"
              className="flex flex-col gap-4"
            >
              {/* Unit Lessons Toolbar */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start sm:items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-primary/15 border border-primary/30 text-primary text-xs font-black flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2
                        id="manage-lessons-heading"
                        className="text-sm sm:text-base font-bold text-white"
                      >
                        دروس الوحدة {selectedSection.position}:{' '}
                        {selectedSection.title}
                      </h2>
                      {selectedSection.is_free ? (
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
                    <p className="text-xs text-white/50">
                      إجمالي الدروس في هذه الوحدة: {lessons.length}{' '}
                      {lessons.length === 1 ? 'درس' : 'دروس'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {lessons.length > 0 && (
                    <div className="relative min-w-[220px]">
                      <Search className="w-4 h-4 text-white/40 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        placeholder="بحث داخل دروس الوحدة..."
                        aria-label="بحث داخل دروس الوحدة"
                        className="w-full pr-10 pl-4 py-2 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 text-xs focus:outline-hidden focus:border-primary/60 transition-colors"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleOpenCreate}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[#0B101B] font-bold text-xs hover:bg-primary/90 transition-all shadow-md shadow-primary/20 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>إضافة درس جديد</span>
                  </button>
                </div>
              </div>

              {/* Lessons List / Empty State */}
              {filteredLessons.length === 0 ? (
                <div className="p-12 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40">
                    <Layers className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-white">
                    {lessons.length === 0
                      ? 'لا توجد دروس في هذه الوحدة بعد'
                      : 'لا توجد دروس مطابقة للبحث'}
                  </h3>
                  <p className="text-xs text-white/50 max-w-sm">
                    {lessons.length === 0
                      ? 'ابدأ بإضافة أول درس داخل هذه الوحدة وتحديد عنوانه وترتيبه وحالة نشره.'
                      : 'جرب تغيير كلمة البحث أو مسح الفلتر لعرض جميع دروس الوحدة.'}
                  </p>
                  {lessons.length === 0 ? (
                    <button
                      type="button"
                      onClick={handleOpenCreate}
                      className="mt-1 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary text-xs font-bold hover:bg-primary/20 transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة أول درس الآن</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="text-xs font-bold text-primary hover:underline cursor-pointer"
                    >
                      إعادة تعيين البحث
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                          <th className="py-4 px-4 font-semibold text-center w-16">
                            #
                          </th>
                          <th className="py-4 px-5 font-semibold">
                            عنوان الدرس والوصف
                          </th>
                          <th className="py-4 px-4 font-semibold">
                            حالة النشر
                          </th>
                          <th className="py-4 px-4 font-semibold">
                            حقيبة الدرس
                          </th>
                          <th className="py-4 px-5 font-semibold text-center">
                            إجراءات
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {filteredLessons.map((lesson) => {
                          const isActionLoading = loadingLessonId === lesson.id
                          const kitHref = getLessonKitHref(
                            selectedCourse.track,
                            selectedSection.position,
                            lesson.lesson_number
                          )

                          return (
                            <tr
                              key={lesson.id}
                              className="hover:bg-white/[0.02] transition-colors"
                            >
                              {/* Lesson Number */}
                              <td className="py-4 px-4 text-center">
                                <span className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 inline-flex items-center justify-center font-black text-primary text-xs">
                                  {lesson.lesson_number}
                                </span>
                              </td>

                              {/* Title & Description */}
                              <td className="py-4 px-5">
                                <div className="flex flex-col gap-1 max-w-lg">
                                  <span className="font-bold text-white text-sm">
                                    {lesson.title}
                                  </span>
                                  {lesson.description && (
                                    <span className="text-xs text-white/55 line-clamp-2 leading-relaxed">
                                      {lesson.description}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Publish Toggle */}
                              <td className="py-4 px-4 whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePublish(lesson)}
                                  disabled={isActionLoading || isPending}
                                  title={
                                    lesson.is_published
                                      ? 'انقر للتحويل إلى مسودة'
                                      : 'انقر للنشر للطلاب'
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer disabled:opacity-60 ${
                                    lesson.is_published
                                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
                                      : 'bg-amber-500/10 text-amber-400 border-amber-500/30 hover:bg-amber-500/20'
                                  }`}
                                >
                                  {isActionLoading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : lesson.is_published ? (
                                    <Eye className="w-3.5 h-3.5 text-emerald-400" />
                                  ) : (
                                    <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                                  )}
                                  <span>
                                    {lesson.is_published ? 'منشور' : 'مسودة'}
                                  </span>
                                </button>
                              </td>

                              {/* Lesson Kit Preview Link */}
                              <td className="py-4 px-4 whitespace-nowrap">
                                {kitHref ? (
                                  <Link
                                    href={kitHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={
                                      lesson.is_published
                                        ? 'معاينة صفحة حقيبة الدرس'
                                        : 'معاينة صفحة حقيبة الدرس (يتطلب نشر الدرس ليظهر للجمهور)'
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary text-xs font-semibold transition-colors"
                                  >
                                    <span>حقيبة الدرس</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </Link>
                                ) : (
                                  <span className="text-xs text-white/35">
                                    غير متاح
                                  </span>
                                )}
                              </td>

                              {/* Edit & Delete Actions */}
                              <td className="py-4 px-5 whitespace-nowrap">
                                <div className="flex items-center justify-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(lesson)}
                                    disabled={isPending}
                                    aria-label={`تعديل درس ${lesson.title}`}
                                    title="تعديل الدرس"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/80 hover:text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <Pencil className="w-3.5 h-3.5 text-primary" />
                                    <span>تعديل</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => {
                                      setDeleteError(null)
                                      setLessonToDelete(lesson)
                                    }}
                                    disabled={isPending}
                                    aria-label={`حذف درس ${lesson.title}`}
                                    title="حذف الدرس"
                                    className="p-1.5 rounded-lg bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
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
            </section>
          )}
        </>
      )}

      {/* Create / Edit Modal */}
      {modalState && selectedCourse && (
        <LessonFormModal
          key={
            modalState.mode === 'edit'
              ? `edit-${modalState.lesson.id}`
              : `create-${selectedCourse.id}-${selectedSection?.id || 'none'}`
          }
          mode={modalState.mode}
          courses={courses}
          initialCourseId={selectedCourse.id}
          initialSections={sections}
          initialSectionId={
            modalState.mode === 'edit'
              ? modalState.lesson.section_id
              : selectedSection?.id || sections[0]?.id || ''
          }
          editingLesson={modalState.mode === 'edit' ? modalState.lesson : null}
          suggestedLessonNumber={nextLessonNumber}
          onClose={() => setModalState(null)}
          onSuccess={handleModalSuccess}
        />
      )}

      {/* Delete Confirmation Modal */}
      <DeleteLessonModal
        lesson={lessonToDelete}
        isPending={isPending}
        error={deleteError}
        onCancel={() => {
          setLessonToDelete(null)
          setDeleteError(null)
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
