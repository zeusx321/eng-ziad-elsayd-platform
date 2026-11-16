'use client'

import React, { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { Course } from '@/types'
import { gradeLabels, trackLabels } from '@/constants'
import { createCourseAction, updateCourseAction } from '@/lib/actions/admin-courses'
import {
  Save,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  Eye,
} from 'lucide-react'

interface CourseFormProps {
  initialCourse?: Course & { is_published?: boolean }
  isEditing?: boolean
}

export function CourseForm({ initialCourse, isEditing = false }: CourseFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const [title, setTitle] = useState(initialCourse?.title || '')
  const [slug, setSlug] = useState(initialCourse?.slug || '')
  const [description, setDescription] = useState(initialCourse?.description || '')
  const [grade, setGrade] = useState(initialCourse?.grade || 'grade_2')
  const [track, setTrack] = useState(initialCourse?.track || 'general')
  const [price, setPrice] = useState<number>(
    typeof initialCourse?.price === 'number'
      ? initialCourse.price
      : initialCourse?.price
      ? Number(initialCourse.price)
      : 170
  )
  const [thumbnailUrl, setThumbnailUrl] = useState(initialCourse?.thumbnail_url || '')
  const [isPublished, setIsPublished] = useState(
    initialCourse?.is_published !== undefined ? Boolean(initialCourse.is_published) : true
  )

  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!title.trim()) {
      setErrorMsg('يرجى إدخال عنوان الكورس')
      return
    }

    startTransition(async () => {
      const payload = {
        title: title.trim(),
        slug: slug.trim() || undefined,
        description: description.trim() || undefined,
        grade,
        track,
        price: Number(price),
        thumbnail_url: thumbnailUrl.trim() || null,
        is_published: isPublished,
      }

      if (isEditing && initialCourse?.id) {
        const res = await updateCourseAction(initialCourse.id, payload)
        if (!res.success) {
          setErrorMsg(res.error || 'حدث خطأ أثناء تعديل الكورس')
        } else {
          setSuccessMsg('تم حفظ التعديلات بنجاح')
          setTimeout(() => {
            router.push('/admin/courses')
            router.refresh()
          }, 1200)
        }
      } else {
        const res = await createCourseAction(payload)
        if (!res.success) {
          setErrorMsg(res.error || 'حدث خطأ أثناء إنشاء الكورس')
        } else {
          setSuccessMsg('تم إنشاء الكورس بنجاح! جاري التوجيه...')
          setTimeout(() => {
            router.push('/admin/courses')
            router.refresh()
          }, 1200)
        }
      }
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 max-w-4xl">
      {/* Notifications */}
      {errorMsg && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm flex items-center gap-3 animate-in fade-in">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center gap-3 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Details Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[#111727] border border-white/10 flex flex-col gap-6 shadow-xl">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
          <span>معلومات الكورس الأساسية</span>
        </h2>

        {/* Title */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-white/90">
            عنوان الكورس <span className="text-red-400">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: كورس الشهر الأول - برمجة عام - تانية ثانوي"
            className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/35 text-sm focus:outline-hidden focus:border-primary/60 transition-colors"
          />
        </div>

        {/* Slug */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-white/90">
            الاسم اللطيف في الرابط (Slug)
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="اتركه فارغاً للتوليد التلقائي (مثال: month-1-grade-2)"
            dir="ltr"
            className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/35 text-sm text-left font-mono focus:outline-hidden focus:border-primary/60 transition-colors"
          />
          <span className="text-xs text-white/40">
            سيكون رابط الكورس في الموقع:{' '}
            <code className="text-primary font-mono">/courses/{slug || '...'}</code>
          </span>
        </div>

        {/* Description */}
        <div className="flex flex-col gap-2">
          <label className="text-sm font-semibold text-white/90">
            وصف الكورس
          </label>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="اكتب وصفاً مختصراً ومميزاً لمحتوى الكورس وما يتعلمه الطالب..."
            className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/35 text-sm focus:outline-hidden focus:border-primary/60 transition-colors leading-relaxed"
          />
        </div>

        {/* Grade & Track Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Grade */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-white/90">
              المرحلة الدراسية <span className="text-red-400">*</span>
            </label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-hidden focus:border-primary/60 cursor-pointer"
            >
              {Object.entries(gradeLabels).map(([key, label]) => (
                <option key={key} value={key} className="bg-[#111727] text-white">
                  {label}
                </option>
              ))}
            </select>
          </div>

          {/* Track */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-white/90">
              المسار الدراسي <span className="text-red-400">*</span>
            </label>
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:outline-hidden focus:border-primary/60 cursor-pointer"
            >
              {Object.entries(trackLabels).map(([key, label]) => (
                <option key={key} value={key} className="bg-[#111727] text-white">
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Price & Published Status */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
          {/* Price */}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-semibold text-white/90">
              سعر الكورس الافتراضي (جنيه مصري) <span className="text-red-400">*</span>
            </label>
            <div className="relative">
              <input
                type="number"
                min="0"
                step="5"
                required
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                placeholder="170"
                className="w-full pr-4 pl-14 py-3 rounded-xl bg-white/5 border border-white/10 text-white font-bold text-sm focus:outline-hidden focus:border-primary/60 transition-colors"
              />
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-primary">
                ج.م
              </span>
            </div>
            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => setPrice(170)}
                className="text-xs px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
              >
                شهري (170 ج.م)
              </button>
              <button
                type="button"
                onClick={() => setPrice(370)}
                className="text-xs px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-white/70 hover:text-white transition-colors"
              >
                ترم كامل (370 ج.م)
              </button>
            </div>
          </div>

          {/* Published Toggle */}
          <div className="flex flex-col gap-2 justify-center">
            <label className="text-sm font-semibold text-white/90">
              حالة النشر في المنصة
            </label>
            <label className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/[0.08] transition-colors">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="w-5 h-5 rounded-md accent-primary cursor-pointer"
              />
              <div className="flex flex-col">
                <span className="text-sm font-bold text-white">
                  {isPublished ? 'منشور (يظهر للطلاب)' : 'مسودة (محجوب عن الطلاب)'}
                </span>
                <span className="text-xs text-white/50">
                  {isPublished
                    ? 'سيظهر الكورس في قائمة الكورسات العامة وصفحة البحث'
                    : 'لن يتمكن الطلاب من مشاهدة الكورس حتى تقوم بنشره'}
                </span>
              </div>
            </label>
          </div>
        </div>
      </div>

      {/* Thumbnail Card */}
      <div className="p-6 sm:p-8 rounded-3xl bg-[#111727] border border-white/10 flex flex-col gap-5 shadow-xl">
        <h2 className="text-lg font-bold text-white flex items-center gap-2 border-b border-white/10 pb-4">
          <ImageIcon className="w-5 h-5 text-primary" />
          <span>صورة غلاف الكورس (Thumbnail)</span>
        </h2>

        <div className="flex flex-col sm:flex-row gap-6 items-start">
          <div className="flex-1 flex flex-col gap-2 w-full">
            <label className="text-sm font-semibold text-white/90">
              رابط الصورة (URL)
            </label>
            <input
              type="text"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="https://... أو /images/auth-student.jpg"
              dir="ltr"
              className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/35 text-sm text-left focus:outline-hidden focus:border-primary/60 transition-colors"
            />
            <span className="text-xs text-white/40 leading-relaxed">
              يمكنك إدخال رابط مباشر للصورة، أو مسار داخلي مثل <code className="text-primary font-mono">/images/auth-student.jpg</code>. إذا تركتها فارغة سيتم استخدام التصميم الافتراضي للمنصة.
            </span>
          </div>

          {/* Preview Box */}
          <div className="w-full sm:w-48 h-32 rounded-2xl bg-white/5 border border-white/10 overflow-hidden flex items-center justify-center shrink-0 relative">
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt="معاينة الغلاف"
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as any).style.display = 'none'
                }}
              />
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-white/40 text-xs">
                <ImageIcon className="w-8 h-8 opacity-40" />
                <span>الغلاف الافتراضي</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Action Buttons Bar */}
      <div className="flex items-center justify-between gap-4 pt-2">
        <Link
          href="/admin/courses"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-full border border-white/20 hover:border-white/40 text-white text-sm font-semibold transition-colors"
        >
          <ArrowRight className="w-4 h-4" />
          <span>إلغاء والعودة</span>
        </Link>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-2 px-8 py-3 rounded-full bg-primary hover:bg-primary/90 text-[#0B101B] font-bold text-sm shadow-lg shadow-primary/20 hover:shadow-primary/35 transition-all duration-200 cursor-pointer disabled:opacity-50"
        >
          {isPending ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#0B101B]" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{isEditing ? 'حفظ التعديلات' : 'إنشاء الكورس الآن'}</span>
        </button>
      </div>
    </form>
  )
}
