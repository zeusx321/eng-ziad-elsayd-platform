'use client'

import React, { useState, useTransition } from 'react'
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
} from 'lucide-react'
import {
  createPlanAction,
  updatePlanAction,
  deletePlanAction,
} from '@/lib/actions/admin-plans'

export interface PlanWithLessonCount {
  id: string
  course_id: string
  price: number
  billing_period: string
  term: string
  created_at?: string
  lessons_count?: number
}

interface CoursePlansManagerProps {
  courseId: string
  courseTitle: string
  initialPlans: PlanWithLessonCount[]
}

export function CoursePlansManager({
  courseId,
  courseTitle,
  initialPlans,
}: CoursePlansManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Message feedback
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Modal states
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingPlan, setEditingPlan] = useState<PlanWithLessonCount | null>(null)
  const [planToDelete, setPlanToDelete] = useState<PlanWithLessonCount | null>(null)

  // Form states
  const [price, setPrice] = useState<number>(170)
  const [billingPeriod, setBillingPeriod] = useState<string>('monthly')
  const [term, setTerm] = useState<string>('term_1')

  // Reset form
  const resetForm = () => {
    setPrice(170)
    setBillingPeriod('monthly')
    setTerm('term_1')
    setShowAddModal(false)
    setEditingPlan(null)
  }

  // Open add modal
  const handleOpenAdd = () => {
    resetForm()
    setShowAddModal(true)
  }

  // Open edit modal
  const handleOpenEdit = (plan: PlanWithLessonCount) => {
    setEditingPlan(plan)
    setPrice(plan.price)
    setBillingPeriod(plan.billing_period || 'monthly')
    setTerm(plan.term || 'term_1')
    setShowAddModal(false)
  }

  // Handle Save (Create or Update)
  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    setSuccessMsg(null)

    if (price < 0 || isNaN(price)) {
      setErrorMsg('سعر الخطة يجب أن يكون رقماً صحيحاً وموجباً')
      return
    }

    startTransition(async () => {
      try {
        if (editingPlan) {
          // Update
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
          // Create
          const res = await createPlanAction({
            course_id: courseId,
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

  // Handle Delete Plan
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
      {/* Feedback Messages */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm flex items-center justify-between gap-3">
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
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-sm flex items-center justify-between gap-3">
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

      {/* Header & Add Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#111727] border border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">خطط الاشتراك والأسعار</h3>
            <p className="text-xs text-white/50">
              إدارة أسعار وخطط الاشتراك المرتبطة بهذا الكورس
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-[#0B101B] font-bold text-xs hover:bg-primary/90 transition-all shadow-md shadow-primary/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة خطة اشتراك جديدة</span>
        </button>
      </div>

      {/* Plans List */}
      {initialPlans.length === 0 ? (
        <div className="p-8 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white/40">
            <CreditCard className="w-5 h-5" />
          </div>
          <p className="text-sm font-semibold text-white">لا توجد خطط اشتراك مسجلة لهذا الكورس حالياً</p>
          <p className="text-xs text-white/50 max-w-sm">
            يمكنك إنشاء خطة اشتراك شهرية (170 ج.م) أو خطة ترم كامل (370 ج.م) لتمكين الطلاب من الاشتراك في الدروس.
          </p>
          <button
            type="button"
            onClick={handleOpenAdd}
            className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary/10 border border-primary/30 text-primary text-xs font-bold hover:bg-primary/20 transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة خطة الآن</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {initialPlans.map((plan) => {
            const isMonthly = plan.billing_period === 'monthly'
            const termLabel = plan.term === 'term_2' ? 'الترم الثاني' : 'الترم الأول'
            const periodLabel = isMonthly ? 'اشتراك شهري' : 'اشتراك ترم كامل'

            return (
              <div
                key={plan.id}
                className="p-5 rounded-2xl bg-[#111727] border border-white/10 hover:border-white/20 transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs font-bold text-white">
                        {periodLabel}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-primary/10 border border-primary/30 text-xs font-bold text-primary">
                        {termLabel}
                      </span>
                    </div>
                    <span className="text-2xl font-black text-primary mt-2">
                      {plan.price.toLocaleString('ar-EG')}{' '}
                      <span className="text-xs font-normal text-white/60">ج.م</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(plan)}
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-white/70 hover:text-white transition-colors"
                      title="تعديل الخطة"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanToDelete(plan)}
                      className="p-2 rounded-lg bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/20 text-rose-400 hover:text-rose-300 transition-colors"
                      title="حذف الخطة"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/5 flex items-center justify-between text-xs text-white/50">
                  <div className="flex items-center gap-1.5">
                    <Video className="w-3.5 h-3.5 text-primary" />
                    <span>عدد الدروس التابعة:</span>
                    <span className="font-bold text-white">
                      {plan.lessons_count ?? 0} درس
                    </span>
                  </div>

                  <Link
                    href={`/admin/lessons?course=${courseId}&plan=${plan.id}`}
                    className="text-primary hover:underline font-medium"
                  >
                    إدارة الدروس ←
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
              {/* Preset Price Buttons */}
              <div>
                <label className="block text-xs font-semibold text-white/70 mb-2">
                  نماذج التسعير السريعة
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
                    شهري (170 ج.م)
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
                    ترم كامل (370 ج.م)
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
                  نوع وفترة الاشتراك *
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

      {/* Delete Plan Modal */}
      {planToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-[#111727] border border-rose-500/30 p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="flex flex-col gap-1 flex-1">
                <h3 className="text-base font-bold text-white">تأكيد حذف خطة الاشتراك</h3>
                <p className="text-xs text-white/60 leading-relaxed">
                  هل أنت متأكد من حذف هذه الخطة (
                  <span className="font-bold text-white">
                    {planToDelete.price} ج.م - {planToDelete.billing_period === 'monthly' ? 'شهري' : 'ترم'}
                  </span>
                  )؟
                </p>
                {planToDelete.lessons_count && planToDelete.lessons_count > 0 ? (
                  <p className="text-[11px] text-rose-400 mt-2 bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/20">
                    تنبيه: يوجد {planToDelete.lessons_count} درس مرتبط بهذه الخطة. يرجى نقل أو حذف الدروس أولاً حتى لا تفشل عملية الحذف.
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
