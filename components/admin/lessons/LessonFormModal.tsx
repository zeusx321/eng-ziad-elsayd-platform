'use client'

import React, { useState, useTransition } from 'react'
import {
  AdminCourseOption,
  AdminCourseSection,
  AdminLessonItem,
} from '@/types'
import {
  createLessonAction,
  getCourseSectionsForAdminAction,
  updateLessonAction,
} from '@/lib/actions/admin-lessons'
import {
  validateLessonNumber,
  validateLessonTitle,
} from '@/lib/lessons/validation'
import { trackLabels } from '@/constants'
import { AlertCircle, Layers, Loader2, X } from 'lucide-react'

interface LessonFormModalProps {
  mode: 'create' | 'edit'
  courses: AdminCourseOption[]
  initialCourseId: string
  initialSections: AdminCourseSection[]
  initialSectionId: string
  editingLesson: AdminLessonItem | null
  suggestedLessonNumber: number
  onClose: () => void
  onSuccess: (
    message: string,
    targetCourseId: string,
    targetSectionId: string
  ) => void
}

export function LessonFormModal({
  mode,
  courses,
  initialCourseId,
  initialSections,
  initialSectionId,
  editingLesson,
  suggestedLessonNumber,
  onClose,
  onSuccess,
}: LessonFormModalProps) {
  const isEditing = mode === 'edit' && editingLesson !== null
  const [isPending, startTransition] = useTransition()
  const [isLoadingSections, setIsLoadingSections] = useState(false)

  const [courseId, setCourseId] = useState<string>(
    isEditing ? editingLesson.course_id : initialCourseId
  )
  const [sectionsForCourse, setSectionsForCourse] =
    useState<AdminCourseSection[]>(initialSections)
  const [sectionId, setSectionId] = useState<string>(
    isEditing
      ? editingLesson.section_id
      : initialSectionId || initialSections[0]?.id || ''
  )
  const [title, setTitle] = useState<string>(
    isEditing ? editingLesson.title : ''
  )
  const [description, setDescription] = useState<string>(
    isEditing ? editingLesson.description || '' : ''
  )
  const [lessonNumber, setLessonNumber] = useState<string>(
    isEditing
      ? String(editingLesson.lesson_number)
      : String(Math.max(1, suggestedLessonNumber))
  )
  const [isPublished, setIsPublished] = useState<boolean>(
    isEditing ? Boolean(editingLesson.is_published) : true
  )
  const [formError, setFormError] = useState<string | null>(null)

  const handleCourseChange = async (nextCourseId: string) => {
    if (isEditing) return
    setCourseId(nextCourseId)
    setFormError(null)

    if (nextCourseId === initialCourseId) {
      setSectionsForCourse(initialSections)
      setSectionId(initialSections[0]?.id || '')
      return
    }

    setIsLoadingSections(true)
    try {
      const res = await getCourseSectionsForAdminAction(nextCourseId)
      if (res.success && res.data) {
        setSectionsForCourse(res.data)
        setSectionId(res.data[0]?.id || '')
      } else {
        setSectionsForCourse([])
        setSectionId('')
        setFormError(res.error || 'تعذر تحميل وحدات الكورس المختار')
      }
    } catch {
      setSectionsForCourse([])
      setSectionId('')
      setFormError('حدث خطأ أثناء تحميل وحدات الكورس')
    } finally {
      setIsLoadingSections(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!courseId) {
      setFormError('يجب اختيار الكورس التابع له الدرس')
      return
    }

    if (!sectionId) {
      setFormError('يجب اختيار الوحدة الدراسية التابع لها الدرس')
      return
    }

    // Ensure selected section belongs to selected course
    const selectedSection = sectionsForCourse.find((s) => s.id === sectionId)
    if (!selectedSection || selectedSection.course_id !== courseId) {
      setFormError('الوحدة المختارة لا تنتمي إلى الكورس المحدد')
      return
    }

    const titleCheck = validateLessonTitle(title)
    if (!titleCheck.valid) {
      setFormError(titleCheck.error)
      return
    }

    const numberCheck = validateLessonNumber(lessonNumber)
    if (!numberCheck.valid) {
      setFormError(numberCheck.error)
      return
    }

    startTransition(async () => {
      try {
        if (isEditing && editingLesson) {
          const res = await updateLessonAction(editingLesson.id, {
            course_id: courseId,
            section_id: sectionId,
            title: titleCheck.value,
            description,
            lesson_number: numberCheck.value,
            is_published: isPublished,
          })

          if (res.success) {
            onSuccess('تم تعديل بيانات الدرس بنجاح', courseId, sectionId)
          } else {
            setFormError(res.error || 'فشل تعديل الدرس')
          }
        } else {
          const res = await createLessonAction({
            course_id: courseId,
            section_id: sectionId,
            title: titleCheck.value,
            description,
            lesson_number: numberCheck.value,
            is_published: isPublished,
          })

          if (res.success) {
            onSuccess('تم إضافة الدرس بنجاح', courseId, sectionId)
          } else {
            setFormError(res.error || 'فشل إنشاء الدرس')
          }
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'حدث خطأ غير متوقع'
        setFormError(message)
      }
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lesson-form-modal-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl bg-[#111727] border border-white/15 p-6 flex flex-col gap-5 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-primary" />
            <h3
              id="lesson-form-modal-title"
              className="text-base font-bold text-white"
            >
              {isEditing ? 'تعديل بيانات الدرس' : 'إضافة درس جديد'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="إغلاق النافذة"
            className="p-1 text-white/50 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span className="font-medium leading-relaxed">{formError}</span>
          </div>
        )}

        <div className="flex flex-col gap-4">
          {/* Course Selection */}
          <div>
            <label
              htmlFor="lesson-course-select"
              className="block text-xs font-semibold text-white/70 mb-1.5"
            >
              الكورس *
            </label>
            <select
              id="lesson-course-select"
              disabled={isEditing || isPending}
              value={courseId}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {courses.map((c) => {
                const trackName =
                  (trackLabels as Record<string, string>)[c.track] || c.track
                return (
                  <option
                    key={c.id}
                    value={c.id}
                    className="bg-[#111727] text-white"
                  >
                    {c.title} ({trackName})
                  </option>
                )
              })}
            </select>
            {isEditing && (
              <p className="text-[11px] text-white/45 mt-1">
                يمكنك نقل الدرس بين وحدات نفس الكورس فقط.
              </p>
            )}
          </div>

          {/* Unit (Section) Selection */}
          <div>
            <label
              htmlFor="lesson-section-select"
              className="block text-xs font-semibold text-white/70 mb-1.5"
            >
              الوحدة الدراسية *
            </label>
            <div className="relative">
              <select
                id="lesson-section-select"
                disabled={
                  isLoadingSections || isPending || sectionsForCourse.length === 0
                }
                value={sectionId}
                onChange={(e) => setSectionId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden cursor-pointer disabled:opacity-60"
              >
                {sectionsForCourse.length === 0 ? (
                  <option value="" className="bg-[#111727] text-white">
                    {isLoadingSections
                      ? 'جاري تحميل الوحدات...'
                      : 'لا توجد وحدات متاحة لهذا الكورس'}
                  </option>
                ) : (
                  sectionsForCourse.map((s) => (
                    <option
                      key={s.id}
                      value={s.id}
                      className="bg-[#111727] text-white"
                    >
                      الوحدة {s.position}: {s.title} (
                      {s.is_free ? 'مجانية' : 'مدفوعة'})
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Title & Lesson Number */}
          <div className="grid grid-cols-4 gap-3">
            <div className="col-span-3">
              <label
                htmlFor="lesson-title-input"
                className="block text-xs font-semibold text-white/70 mb-1.5"
              >
                عنوان الدرس *
              </label>
              <input
                id="lesson-title-input"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: كيف يعمل الذكاء الاصطناعي"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden"
              />
            </div>

            <div className="col-span-1">
              <label
                htmlFor="lesson-number-input"
                className="block text-xs font-semibold text-white/70 mb-1.5"
              >
                الترتيب *
              </label>
              <input
                id="lesson-number-input"
                type="number"
                min={1}
                step={1}
                required
                value={lessonNumber}
                onChange={(e) => setLessonNumber(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm text-center font-bold focus:border-primary/60 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label
              htmlFor="lesson-description-input"
              className="block text-xs font-semibold text-white/70 mb-1.5"
            >
              وصف الدرس (اختياري)
            </label>
            <textarea
              id="lesson-description-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="نبذة مختصرة عن محاور ومحتوى الدرس..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden resize-none"
            />
          </div>

          {/* Published Toggle */}
          <label className="flex items-center justify-between p-3.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-white">
                نشر الدرس للطلاب
              </span>
              <span className="text-[11px] text-white/45">
                عند إلغاء التحديد يُحفظ الدرس كمسودة للإدارة فقط
              </span>
            </div>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              className="w-5 h-5 accent-primary cursor-pointer rounded"
            />
          </label>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="submit"
            disabled={isPending || isLoadingSections || !sectionId}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-[#0B101B] text-xs font-bold transition-all shadow-md shadow-primary/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{isEditing ? 'حفظ التعديلات' : 'إضافة الدرس'}</span>
          </button>
        </div>
      </form>
    </div>
  )
}
