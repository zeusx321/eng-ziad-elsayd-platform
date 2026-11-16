'use client'

import React, { useState, useMemo, useTransition } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  Video,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  AlertTriangle,
  Search,
  ExternalLink,
  Eye,
  EyeOff,
  Play,
  Film,
  BookOpen,
  CreditCard,
} from 'lucide-react'
import {
  createLessonAction,
  updateLessonAction,
  toggleLessonPublishAction,
  deleteLessonAction,
} from '@/lib/actions/admin-lessons'

export interface LessonItem {
  id: string
  plan_id: string
  title: string
  description?: string | null
  lesson_number: number
  video_url: string
  is_published: boolean
  created_at?: string
  plan?: {
    id: string
    course_id: string
    billing_period: string
    term: string
    price: number
    course_title?: string
  }
}

interface CourseItem {
  id: string
  title: string
}

interface PlanOption {
  id: string
  course_id: string
  billing_period: string
  term: string
  price: number
}

interface LessonsManagementClientProps {
  initialLessons: LessonItem[]
  courses: CourseItem[]
  plans: PlanOption[]
  initialCourseId?: string
  initialPlanId?: string
}

export function LessonsManagementClient({
  initialLessons,
  courses,
  plans,
  initialCourseId,
  initialPlanId,
}: LessonsManagementClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Filter states
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    initialCourseId || 'all'
  )
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    initialPlanId || 'all'
  )
  const [searchTerm, setSearchTerm] = useState('')

  // Toast feedback
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [loadingLessonId, setLoadingLessonId] = useState<string | null>(null)

  // Modals
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingLesson, setEditingLesson] = useState<LessonItem | null>(null)
  const [lessonToDelete, setLessonToDelete] = useState<LessonItem | null>(null)
  const [previewVideoUrl, setPreviewVideoUrl] = useState<string | null>(null)

  // Form states
  const [formPlanId, setFormPlanId] = useState<string>(
    initialPlanId || plans[0]?.id || ''
  )
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [lessonNumber, setLessonNumber] = useState<number>(1)
  const [videoUrl, setVideoUrl] = useState('')
  const [isPublished, setIsPublished] = useState(true)

  // Plans available for selected course filter
  const availablePlansForFilter = useMemo(() => {
    if (selectedCourseId === 'all') return plans
    return plans.filter((p) => p.course_id === selectedCourseId)
  }, [plans, selectedCourseId])

  // Filtered lessons
  const filteredLessons = useMemo(() => {
    return initialLessons.filter((lesson) => {
      // Course filter
      if (selectedCourseId !== 'all') {
        if (lesson.plan?.course_id !== selectedCourseId) return false
      }

      // Plan filter
      if (selectedPlanId !== 'all') {
        if (lesson.plan_id !== selectedPlanId) return false
      }

      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim()
        const matchesTitle = lesson.title?.toLowerCase().includes(term)
        const matchesDesc = lesson.description?.toLowerCase().includes(term)
        if (!matchesTitle && !matchesDesc) return false
      }

      return true
    })
  }, [initialLessons, selectedCourseId, selectedPlanId, searchTerm])

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setLessonNumber(1)
    setVideoUrl('')
    setIsPublished(true)
    setShowAddModal(false)
    setEditingLesson(null)
  }

  const handleOpenAdd = () => {
    resetForm()
    // Default to first plan or selected plan
    const defaultPlan =
      selectedPlanId !== 'all'
        ? selectedPlanId
        : availablePlansForFilter[0]?.id || plans[0]?.id || ''
    setFormPlanId(defaultPlan)

    // Auto increment lesson number
    const maxNum = filteredLessons.reduce(
      (max, l) => Math.max(max, l.lesson_number || 0),
      0
    )
    setLessonNumber(maxNum + 1)
    setShowAddModal(true)
  }

  const handleOpenEdit = (lesson: LessonItem) => {
    setEditingLesson(lesson)
    setFormPlanId(lesson.plan_id)
    setTitle(lesson.title)
    setDescription(lesson.description || '')
    setLessonNumber(lesson.lesson_number || 1)
    setVideoUrl(lesson.video_url || '')
    setIsPublished(lesson.is_published)
    setShowAddModal(false)
  }

  // Toggle publish
  const handleTogglePublish = (lesson: LessonItem) => {
    setErrorMsg(null)
    setSuccessMsg(null)
    setLoadingLessonId(lesson.id)

    startTransition(async () => {
      try {
        const res = await toggleLessonPublishAction(lesson.id, lesson.is_published)
        if (res.success) {
          setSuccessMsg(
            lesson.is_published
              ? `تم إلغاء نشر درس "${lesson.title}"`
              : `تم نشر درس "${lesson.title}" بنجاح للطلاب`
          )
          router.refresh()
        } else {
          setErrorMsg(res.error || 'فشل تحديث حالة نشر الدرس')
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'حدث خطأ غير متوقع')
      } finally {
        setLoadingLessonId(null)
      }
    })
  }

  // Save lesson (Create or Edit)
  const handleSaveLesson = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!title.trim()) {
      setErrorMsg('عنوان الدرس مطلوب')
      return
    }

    if (!formPlanId) {
      setErrorMsg('يجب اختيار الخطة الدراسية التابع لها الدرس')
      return
    }

    startTransition(async () => {
      try {
        if (editingLesson) {
          const res = await updateLessonAction(editingLesson.id, {
            title,
            description,
            lesson_number: lessonNumber,
            video_url: videoUrl,
            is_published: isPublished,
          })
          if (res.success) {
            setSuccessMsg('تم تعديل بيانات الدرس بنجاح')
            resetForm()
            router.refresh()
          } else {
            setErrorMsg(res.error || 'فشل تعديل الدرس')
          }
        } else {
          const res = await createLessonAction({
            plan_id: formPlanId,
            title,
            description,
            lesson_number: lessonNumber,
            video_url: videoUrl,
            is_published: isPublished,
          })
          if (res.success) {
            setSuccessMsg('تم إضافة الدرس بنجاح')
            resetForm()
            router.refresh()
          } else {
            setErrorMsg(res.error || 'فشل إنشاء الدرس')
          }
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'حدث خطأ غير متوقع')
      }
    })
  }

  // Delete lesson
  const handleDeleteLesson = () => {
    if (!lessonToDelete) return
    setErrorMsg(null)
    setSuccessMsg(null)

    startTransition(async () => {
      try {
        const res = await deleteLessonAction(lessonToDelete.id)
        if (res.success) {
          setSuccessMsg('تم حذف الدرس بنجاح')
          setLessonToDelete(null)
          router.refresh()
        } else {
          setErrorMsg(res.error || 'فشل حذف الدرس')
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'حدث خطأ غير متوقع')
      }
    })
  }

  // Helper to get embeddable video URL for modal
  const getEmbedUrl = (url: string) => {
    if (!url) return null
    // YouTube
    const ytMatch = url.match(
      /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/
    )
    if (ytMatch && ytMatch[1]) {
      return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`
    }
    // Vimeo
    const vimeoMatch = url.match(/vimeo\.com\/(?:video\/)?([0-9]+)/)
    if (vimeoMatch && vimeoMatch[1]) {
      return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`
    }
    return url
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Toast Messages */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span className="font-medium">{successMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMsg(null)}
            className="p-1 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span className="font-medium">{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="p-1 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter and Action Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-white/40 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث بعنوان الدرس أو الشرح..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 text-sm focus:outline-hidden focus:border-primary/60 transition-colors"
          />
        </div>

        {/* Filter Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Select Course */}
          <select
            value={selectedCourseId}
            onChange={(e) => {
              setSelectedCourseId(e.target.value)
              setSelectedPlanId('all')
            }}
            className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer min-w-[170px]"
          >
            <option value="all" className="bg-[#111727] text-white">كل الكورسات</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#111727] text-white">
                {c.title}
              </option>
            ))}
          </select>

          {/* Select Plan */}
          <select
            value={selectedPlanId}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer min-w-[170px]"
          >
            <option value="all" className="bg-[#111727] text-white">كل الخطط الدراسية</option>
            {availablePlansForFilter.map((p) => {
              const label = `${p.billing_period === 'monthly' ? 'شهري' : 'ترم'} - ${
                p.term === 'term_2' ? 'ترم 2' : 'ترم 1'
              } (${p.price} ج.م)`
              return (
                <option key={p.id} value={p.id} className="bg-[#111727] text-white">
                  {label}
                </option>
              )
            })}
          </select>

          {(selectedCourseId !== 'all' || selectedPlanId !== 'all' || searchTerm) && (
            <button
              type="button"
              onClick={() => {
                setSelectedCourseId('all')
                setSelectedPlanId('all')
                setSearchTerm('')
              }}
              className="text-xs text-primary hover:underline px-1.5"
            >
              إعادة تعيين
            </button>
          )}

          {/* Add Lesson Button */}
          <button
            type="button"
            onClick={handleOpenAdd}
            disabled={plans.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[#0B101B] font-bold text-xs hover:bg-primary/90 transition-all shadow-md shadow-primary/20 hover:scale-[1.02] cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة درس جديد</span>
          </button>
        </div>
      </div>

      {/* Warning if no plans exist in system */}
      {plans.length === 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              لا توجد أي خطط اشتراك مسجلة حالياً. يجب إنشاء خطة اشتراك لكورس واحد على الأقل قبل إضافة الدروس.
            </span>
          </div>
          <Link
            href="/admin/plans"
            className="px-3 py-1 rounded-lg bg-amber-500 text-[#0B101B] font-bold text-xs hover:bg-amber-400"
          >
            إنشاء خطة اشتراك
          </Link>
        </div>
      )}

      {/* Lessons Table or Empty State */}
      {filteredLessons.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40 text-xl">
            <Film className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">لا توجد دروس مطابقة للعرض</h3>
          <p className="text-xs text-white/50 max-w-sm">
            يمكنك إضافة دروس جديدة وتحديد روابط الفيديو وحالة النشر للطلاب المشتركين.
          </p>
          {plans.length > 0 && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة درس الآن</span>
            </button>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                  <th className="py-4 px-4 font-semibold text-center w-16">#</th>
                  <th className="py-4 px-5 font-semibold">عنوان الدرس والشرح</th>
                  <th className="py-4 px-4 font-semibold">الكورس والخطة</th>
                  <th className="py-4 px-4 font-semibold">الفيديو</th>
                  <th className="py-4 px-4 font-semibold">حالة النشر</th>
                  <th className="py-4 px-5 font-semibold text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredLessons.map((lesson) => {
                  const isActionLoading = loadingLessonId === lesson.id
                  const planText = lesson.plan
                    ? `${lesson.plan.billing_period === 'monthly' ? 'شهري' : 'ترم'} (${lesson.plan.price} ج.م)`
                    : 'خطة غير معروفة'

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
                        <div className="flex flex-col gap-1 max-w-md">
                          <span className="font-bold text-white text-sm">
                            {lesson.title}
                          </span>
                          {lesson.description && (
                            <span className="text-xs text-white/50 line-clamp-1">
                              {lesson.description}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Course & Plan badge */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          <span className="text-xs font-semibold text-white/90">
                            {lesson.plan?.course_title || 'كورس عام'}
                          </span>
                          <span className="text-[11px] text-white/45 font-medium">
                            {planText}
                          </span>
                        </div>
                      </td>

                      {/* Video Link & Preview */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {lesson.video_url ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewVideoUrl(lesson.video_url)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 border border-primary/30 text-primary text-xs font-semibold transition-colors cursor-pointer"
                              title="معاينة وتشغيل الفيديو"
                            >
                              <Play className="w-3 h-3 fill-primary" />
                              <span>معاينة</span>
                            </button>
                            <a
                              href={lesson.video_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-white/40 hover:text-white transition-colors"
                              title="فتح الرابط في صفحة جديدة"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          </div>
                        ) : (
                          <span className="text-xs text-white/35">بدون رابط فيديو</span>
                        )}
                      </td>

                      {/* Publish Toggle Button */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleTogglePublish(lesson)}
                          disabled={isActionLoading || isPending}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all cursor-pointer ${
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
                          <span>{lesson.is_published ? 'منشور' : 'مسودة'}</span>
                        </button>
                      </td>

                      {/* Action buttons */}
                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(lesson)}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-colors"
                            title="تعديل الدرس"
                          >
                            <Pencil className="w-3.5 h-3.5 text-primary" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setLessonToDelete(lesson)}
                            className="p-1.5 rounded-lg bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                            title="حذف الدرس"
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

      {/* Video Preview Modal */}
      {previewVideoUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md">
          <div className="w-full max-w-3xl rounded-2xl bg-[#111727] border border-white/15 p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-primary" />
                <h3 className="text-sm font-bold text-white">معاينة فيديو الدرس</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideoUrl(null)}
                className="p-1 text-white/50 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black border border-white/10 flex items-center justify-center">
              {getEmbedUrl(previewVideoUrl)?.includes('embed') ||
              getEmbedUrl(previewVideoUrl)?.includes('player.vimeo') ? (
                <iframe
                  src={getEmbedUrl(previewVideoUrl)!}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={previewVideoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-contain"
                >
                  متصفحك لا يدعم تشغيل هذا الفيديو مباشرة.
                </video>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-white/60">
              <span className="font-mono truncate max-w-md">{previewVideoUrl}</span>
              <a
                href={previewVideoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary hover:underline flex items-center gap-1"
              >
                <span>فتح في نافذة جديدة</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Lesson Modal */}
      {(showAddModal || editingLesson) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form
            onSubmit={handleSaveLesson}
            className="w-full max-w-lg rounded-2xl bg-[#111727] border border-white/15 p-6 flex flex-col gap-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <Video className="w-5 h-5 text-primary" />
                <h3 className="text-base font-bold text-white">
                  {editingLesson ? 'تعديل بيانات الدرس' : 'إضافة درس جديد'}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="p-1 text-white/50 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Plan Selection (Only for Add) */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  الخطة الدراسية التابع لها الدرس *
                </label>
                <select
                  disabled={Boolean(editingLesson)}
                  value={formPlanId}
                  onChange={(e) => setFormPlanId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden cursor-pointer disabled:opacity-50"
                >
                  {plans.map((p) => {
                    const label = `${p.billing_period === 'monthly' ? 'شهري' : 'ترم'} - ${
                      p.term === 'term_2' ? 'ترم 2' : 'ترم 1'
                    } (${p.price} ج.م)`
                    return (
                      <option key={p.id} value={p.id} className="bg-[#111727] text-white">
                        {label}
                      </option>
                    )
                  })}
                </select>
              </div>

              {/* Title & Lesson Number in row */}
              <div className="grid grid-cols-4 gap-3">
                <div className="col-span-3">
                  <label className="block text-xs font-semibold text-white/70 mb-1.5">
                    عنوان الدرس *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="مثال: مدخل إلى الخوارزميات وهياكل البيانات"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden"
                  />
                </div>

                <div className="col-span-1">
                  <label className="block text-xs font-semibold text-white/70 mb-1.5">
                    رقم الدرس *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={lessonNumber}
                    onChange={(e) => setLessonNumber(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm text-center font-bold focus:border-primary/60 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Video URL */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  رابط الفيديو (YouTube / Vimeo / Direct URL) *
                </label>
                <input
                  type="url"
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm font-mono focus:border-primary/60 focus:outline-hidden"
                />
                <p className="text-[11px] text-white/40 mt-1">
                  يتم حماية هذا الرابط ولا يُعرض إلا للطلاب أصحاب الاشتراكات السارية.
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  وصف وملخص الدرس (اختياري)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="أبرز النقاط والمفاهيم المشروحة في هذه الحصة..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden resize-none"
                />
              </div>

              {/* Published Toggle */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-white/5 border border-white/10">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs font-bold text-white">نشر الدرس للطلاب فوراً</span>
                  <span className="text-[11px] text-white/45">
                    إذا تم إلغاء التحديد سيظهر كمسودة للإدارة فقط
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-5 h-5 accent-primary cursor-pointer rounded"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/10">
              <button
                type="button"
                onClick={resetForm}
                disabled={isPending}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-[#0B101B] text-xs font-bold transition-all shadow-md shadow-primary/20 cursor-pointer"
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{editingLesson ? 'حفظ التعديلات' : 'إضافة الدرس'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {lessonToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-[#111727] border border-rose-500/30 p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <h3 className="text-base font-bold text-white">تأكيد حذف الدرس</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  هل أنت متأكد من حذف الدرس:
                  <span className="font-bold text-white block mt-1">
                    "{lessonToDelete.title}" (الدرس رقم {lessonToDelete.lesson_number})
                  </span>
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setLessonToDelete(null)}
                disabled={isPending}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleDeleteLesson}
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
