'use client'

import React, { useState, useMemo, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  CreditCard,
  Plus,
  Pencil,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Video,
  X,
  AlertTriangle,
  Search,
  Filter,
  BookOpen,
} from 'lucide-react'
import {
  createPlanAction,
  updatePlanAction,
  deletePlanAction,
} from '@/lib/actions/admin-plans'

export interface PlanItem {
  id: string
  course_id: string
  price: number
  billing_period: string
  term: string | number
  created_at?: string
  lessons_count?: number
  course?: {
    id: string
    title: string
    grade: string
    track: string
  }
}

interface CourseOption {
  id: string
  title: string
}

interface PlansManagementClientProps {
  initialPlans: PlanItem[]
  courses: CourseOption[]
}

export function PlansManagementClient({
  initialPlans,
  courses,
}: PlansManagementClientProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Filter states
  const [selectedCourseId, setSelectedCourseId] = useState<string>('all')
  const [selectedPeriod, setSelectedPeriod] = useState<string>('all')
  const [selectedTerm, setSelectedTerm] = useState<string>('all')

  // Feedback states
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null)
  const [planToDelete, setPlanToDelete] = useState<PlanItem | null>(null)

  // Form states
  const [formCourseId, setFormCourseId] = useState<string>(courses[0]?.id || '')
  const [price, setPrice] = useState<number>(170)
  const [billingPeriod, setBillingPeriod] = useState<string>('monthly')
  const [term, setTerm] = useState<string>('term_1')

  // Filtered plans
  const filteredPlans = useMemo(() => {
    return initialPlans.filter((plan) => {
      if (selectedCourseId !== 'all' && plan.course_id !== selectedCourseId) {
        return false
      }
      if (selectedPeriod !== 'all' && plan.billing_period !== selectedPeriod) {
        return false
      }
      if (selectedTerm !== 'all') {
        const isPlanTerm2 = plan.term === 2 || plan.term === '2' || plan.term === 'term_2'
        if (selectedTerm === 'term_2' && !isPlanTerm2) return false
        if (selectedTerm === 'term_1' && isPlanTerm2) return false
      }
      return true
    })
  }, [initialPlans, selectedCourseId, selectedPeriod, selectedTerm])

  const resetForm = () => {
    setFormCourseId(courses[0]?.id || '')
    setPrice(170)
    setBillingPeriod('monthly')
    setTerm('term_1')
    setShowAddModal(false)
    setEditingPlan(null)
  }

  const handleOpenAdd = () => {
    resetForm()
    setShowAddModal(true)
  }

  const handleOpenEdit = (plan: PlanItem) => {
    setEditingPlan(plan)
    setFormCourseId(plan.course_id)
    setPrice(plan.price)
    setBillingPeriod(plan.billing_period || 'monthly')
    const isPlanTerm2 = plan.term === 2 || plan.term === '2' || plan.term === 'term_2'
    setTerm(isPlanTerm2 ? 'term_2' : 'term_1')
    setShowAddModal(false)
  }

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (!formCourseId) {
      setErrorMsg('يجب اختيار كورس مرتبط بالخطة')
      return
    }

    if (price < 0 || isNaN(price)) {
      setErrorMsg('سعر الخطة يجب أن يكون رقماً صحيحاً وموجباً')
      return
    }

    startTransition(async () => {
      try {
        if (editingPlan) {
          const res = await updatePlanAction(editingPlan.id, {
            price,
            billing_period: billingPeriod,
            term,
          })
          if (res.success) {
            setSuccessMsg('تم تعديل خطة الاشتراك بنجاح')
            resetForm()
            router.refresh()
          } else {
            setErrorMsg(res.error || 'فشل تعديل الخطة')
          }
        } else {
          const res = await createPlanAction({
            course_id: formCourseId,
            price,
            billing_period: billingPeriod,
            term,
          })
          if (res.success) {
            setSuccessMsg('تم إنشاء خطة الاشتراك بنجاح')
            resetForm()
            router.refresh()
          } else {
            setErrorMsg(res.error || 'فشل إنشاء الخطة')
          }
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'حدث خطأ غير متوقع')
      }
    })
  }

  const handleDeletePlan = () => {
    if (!planToDelete) return
    setErrorMsg(null)
    setSuccessMsg(null)

    startTransition(async () => {
      try {
        const res = await deletePlanAction(planToDelete.id)
        if (res.success) {
          setSuccessMsg('تم حذف خطة الاشتراك بنجاح')
          setPlanToDelete(null)
          router.refresh()
        } else {
          setErrorMsg(res.error || 'فشل حذف الخطة')
        }
      } catch (err: any) {
        setErrorMsg(err?.message || 'حدث خطأ غير متوقع')
      }
    })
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

      {/* Filter and Controls Header */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Filter by Course */}
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer min-w-[200px]"
          >
            <option value="all" className="bg-[#111727] text-white">كل الكورسات</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id} className="bg-[#111727] text-white">
                {c.title}
              </option>
            ))}
          </select>

          {/* Filter by Period */}
          <select
            value={selectedPeriod}
            onChange={(e) => setSelectedPeriod(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل أنواع الاشتراكات</option>
            <option value="monthly" className="bg-[#111727] text-white">شهري</option>
            <option value="term" className="bg-[#111727] text-white">ترم كامل</option>
          </select>

          {/* Filter by Term */}
          <select
            value={selectedTerm}
            onChange={(e) => setSelectedTerm(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل الفصول الدراسية</option>
            <option value="term_1" className="bg-[#111727] text-white">الترم الأول</option>
            <option value="term_2" className="bg-[#111727] text-white">الترم الثاني</option>
          </select>

          {(selectedCourseId !== 'all' || selectedPeriod !== 'all' || selectedTerm !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSelectedCourseId('all')
                setSelectedPeriod('all')
                setSelectedTerm('all')
              }}
              className="text-xs text-primary hover:underline px-2"
            >
              إعادة تعيين
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-[#0B101B] font-bold text-xs hover:bg-primary/90 transition-all shadow-md shadow-primary/20 hover:scale-[1.02] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خطة اشتراك جديدة</span>
        </button>
      </div>

      {/* Plans Grid or Empty State */}
      {filteredPlans.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40 text-xl">
            <CreditCard className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">لا توجد خطط اشتراك مسجلة مطابقة</h3>
          <p className="text-xs text-white/50 max-w-sm">
            يمكنك إنشاء خطط اشتراك شهرية أو فصلية لكورسات المنصة وتحديد أسعارها بالجنيه المصري.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة أول خطة اشتراك</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredPlans.map((plan) => {
            const isMonthly = plan.billing_period === 'monthly'
            const isPlanTerm2 = plan.term === 2 || plan.term === '2' || plan.term === 'term_2'
            const termLabel = isPlanTerm2 ? 'الترم الثاني' : 'الترم الأول'
            const periodLabel = isMonthly ? 'اشتراك شهري' : 'اشتراك ترم كامل'
            const courseTitle = plan.course?.title || 'كورس غير محدد'

            return (
              <div
                key={plan.id}
                className="p-5 rounded-2xl bg-[#111727] border border-white/10 hover:border-white/20 transition-all flex flex-col justify-between gap-5 group"
              >
                <div className="flex flex-col gap-3">
                  {/* Course Name Header */}
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/admin/courses/${plan.course_id}`}
                      className="font-bold text-white text-sm hover:text-primary transition-colors flex items-center gap-1.5 line-clamp-1"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>{courseTitle}</span>
                    </Link>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(plan)}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-colors"
                        title="تعديل الخطة"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlanToDelete(plan)}
                        className="p-1.5 rounded-lg bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                        title="حذف الخطة"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Badges & Price */}
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-[11px] font-bold text-white/90">
                      {periodLabel}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-primary/10 border border-primary/30 text-[11px] font-bold text-primary">
                      {termLabel}
                    </span>
                  </div>

                  <div className="mt-1">
                    <span className="text-2xl font-black text-primary">
                      {plan.price.toLocaleString('ar-EG')}{' '}
                      <span className="text-xs font-normal text-white/60">ج.م</span>
                    </span>
                  </div>
                </div>

                {/* Footer with Lessons count & manage link */}
                <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-white/50">
                  <div className="flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-primary" />
                    <span>الدروس:</span>
                    <span className="font-bold text-white">
                      {plan.lessons_count ?? 0}
                    </span>
                  </div>

                  <Link
                    href={`/admin/lessons?course=${plan.course_id}&plan=${plan.id}`}
                    className="text-primary hover:underline font-medium text-[11px]"
                  >
                    إدارة دروس الخطة ←
                  </Link>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Add / Edit Plan Modal */}
      {(showAddModal || editingPlan) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <form
            onSubmit={handleSavePlan}
            className="w-full max-w-lg rounded-2xl bg-[#111727] border border-white/15 p-6 flex flex-col gap-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-5 h-5 text-primary" />
                <h3 className="text-base font-bold text-white">
                  {editingPlan ? 'تعديل خطة الاشتراك' : 'إضافة خطة اشتراك جديدة'}
                </h3>
              </div>
              <button
                type="button"
                onClick={resetForm}
                className="p-1 text-white/50 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {/* Select Course (disabled in edit mode) */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  الكورس التابعة له الخطة *
                </label>
                <select
                  disabled={Boolean(editingPlan)}
                  value={formCourseId}
                  onChange={(e) => setFormCourseId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden cursor-pointer disabled:opacity-50"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#111727] text-white">
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Price presets */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-2">
                  نماذج التسعير الموصى بها
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPrice(170)
                      setBillingPeriod('monthly')
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center ${
                      price === 170 && billingPeriod === 'monthly'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    اشتراك شهري (170 ج.م)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrice(370)
                      setBillingPeriod('term')
                    }}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all text-center ${
                      price === 370 && billingPeriod === 'term'
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-white/10 bg-white/5 text-white/70 hover:bg-white/10'
                    }`}
                  >
                    اشتراك ترم كامل (370 ج.م)
                  </button>
                </div>
              </div>

              {/* Price Input */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  السعر (جنيه مصري - EGP) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  value={price}
                  onChange={(e) => setPrice(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden"
                />
              </div>

              {/* Billing Period */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  نوع وفترة الخطة *
                </label>
                <select
                  value={billingPeriod}
                  onChange={(e) => setBillingPeriod(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden cursor-pointer"
                >
                  <option value="monthly" className="bg-[#111727] text-white">
                    شهري (Monthly)
                  </option>
                  <option value="term" className="bg-[#111727] text-white">
                    ترم كامل (Full Term)
                  </option>
                </select>
              </div>

              {/* Term */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-1.5">
                  الفصل الدراسي (الترم) *
                </label>
                <select
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-sm focus:border-primary/60 focus:outline-hidden cursor-pointer"
                >
                  <option value="term_1" className="bg-[#111727] text-white">
                    الترم الأول (Term 1)
                  </option>
                  <option value="term_2" className="bg-[#111727] text-white">
                    الترم الثاني (Term 2)
                  </option>
                </select>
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
                <span>{editingPlan ? 'حفظ التعديلات' : 'إضافة الخطة'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {planToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-[#111727] border border-rose-500/30 p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <h3 className="text-base font-bold text-white">تأكيد حذف الخطة</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  هل أنت متأكد من حذف هذه الخطة التابعة لكورس "
                  <span className="font-bold text-white">{planToDelete.course?.title}</span>
                  " بسعر {planToDelete.price} ج.م؟
                </p>
                {planToDelete.lessons_count && planToDelete.lessons_count > 0 ? (
                  <p className="text-[11px] text-rose-400 mt-2 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/20">
                    تنبيه: يوجد {planToDelete.lessons_count} درس مرتبط بهذه الخطة. يرجى حذف الدروس أولاً حتى لا تفشل عملية الحذف.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setPlanToDelete(null)}
                disabled={isPending}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleDeletePlan}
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
