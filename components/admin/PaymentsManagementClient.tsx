'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import {
  CreditCard,
  Search,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Receipt,
  Calendar,
  Wallet,
} from 'lucide-react'

export interface PaymentItem {
  id: string
  subscription_id?: string | null
  amount: number
  status: string
  payment_method?: string | null
  created_at?: string | null
}

interface PaymentsManagementClientProps {
  initialPayments: PaymentItem[]
}

const methodLabels: Record<string, string> = {
  vodafone_cash: 'فودافون كاش',
  card: 'بطاقة بنكية',
  credit_card: 'بطاقة ائتمان',
  fawry: 'فوري',
  instapay: 'إنستاباي',
  manual: 'تحويل يدوي',
}

export function PaymentsManagementClient({
  initialPayments,
}: PaymentsManagementClientProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')
  const [selectedMethod, setSelectedMethod] = useState<string>('all')

  const filteredPayments = useMemo(() => {
    return initialPayments.filter((p) => {
      // Status filter
      if (selectedStatus !== 'all' && p.status !== selectedStatus) {
        return false
      }

      // Method filter
      if (selectedMethod !== 'all' && p.payment_method !== selectedMethod) {
        return false
      }

      // Search
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim()
        const matchesId = p.id?.toLowerCase().includes(term)
        const matchesSub = p.subscription_id?.toLowerCase().includes(term)
        const matchesMethod = p.payment_method?.toLowerCase().includes(term)
        if (!matchesId && !matchesSub && !matchesMethod) return false
      }

      return true
    })
  }, [initialPayments, searchTerm, selectedStatus, selectedMethod])

  // Metrics
  const completedPayments = initialPayments.filter((p) => p.status === 'completed')
  const pendingPayments = initialPayments.filter((p) => p.status === 'pending')
  const totalRevenue = completedPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0)

  return (
    <div className="flex flex-col gap-6">
      {/* Financial Overview Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-white/50 font-medium">إجمالي الإيرادات المكتملة</span>
            <span className="text-2xl font-black text-primary">
              {totalRevenue.toLocaleString('ar-EG')}{' '}
              <span className="text-xs font-normal text-white/60">ج.م</span>
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-white/50 font-medium">العمليات الناجحة</span>
            <span className="text-2xl font-black text-white">
              {completedPayments.length.toLocaleString('ar-EG')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex items-center justify-between sm:col-span-2 lg:col-span-1">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-white/50 font-medium">العمليات المعلقة / قيد المراجعة</span>
            <span className="text-2xl font-black text-amber-400">
              {pendingPayments.length.toLocaleString('ar-EG')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-white/40 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث برقم المعاملة أو وسيلة الدفع..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 text-sm focus:outline-hidden focus:border-primary/60 transition-colors"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل حالات الدفع</option>
            <option value="completed" className="bg-[#111727] text-white">مكتمل</option>
            <option value="pending" className="bg-[#111727] text-white">معلق</option>
            <option value="failed" className="bg-[#111727] text-white">فشل</option>
          </select>

          {/* Payment Method Filter */}
          <select
            value={selectedMethod}
            onChange={(e) => setSelectedMethod(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل وسائل الدفع</option>
            {Object.entries(methodLabels).map(([key, label]) => (
              <option key={key} value={key} className="bg-[#111727] text-white">
                {label}
              </option>
            ))}
          </select>

          {(searchTerm || selectedStatus !== 'all' || selectedMethod !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('')
                setSelectedStatus('all')
                setSelectedMethod('all')
              }}
              className="text-xs text-primary hover:underline px-2"
            >
              إعادة تعيين
            </button>
          )}
        </div>
      </div>

      {/* Payments Table / Empty State */}
      {filteredPayments.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40 text-xl">
            <Receipt className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">لا توجد عمليات دفع مسجلة</h3>
          <p className="text-xs text-white/50 max-w-sm">
            عند قيام الطلاب بالاشتراك والدفع عبر المنصة، ستظهر كافة المعاملات المالية وتفاصيلها هنا.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                  <th className="py-4 px-5 font-semibold">معرّف المعاملة</th>
                  <th className="py-4 px-4 font-semibold">المبلغ</th>
                  <th className="py-4 px-4 font-semibold">حالة الدفع</th>
                  <th className="py-4 px-4 font-semibold">وسيلة الدفع</th>
                  <th className="py-4 px-4 font-semibold">تاريخ العملية</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredPayments.map((p) => {
                  const methodText =
                    methodLabels[p.payment_method || ''] || p.payment_method || 'غير محدد'
                  const formattedDate = p.created_at
                    ? new Date(p.created_at).toLocaleDateString('ar-EG', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : 'غير محدد'

                  const isCompleted = p.status === 'completed'
                  const isPending = p.status === 'pending'

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      {/* ID */}
                      <td className="py-4 px-5">
                        <div className="flex flex-col">
                          <span className="font-mono text-xs text-white font-bold">
                            {p.id.slice(0, 13)}...
                          </span>
                          {p.subscription_id && (
                            <span className="text-[11px] font-mono text-white/40">
                              اشتراك: {p.subscription_id.slice(0, 8)}...
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="py-4 px-4 font-black text-primary text-sm whitespace-nowrap">
                        {Number(p.amount).toLocaleString('ar-EG')}{' '}
                        <span className="text-xs font-normal text-white/60">ج.م</span>
                      </td>

                      {/* Status */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {isCompleted ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            مكتمل بنجاح
                          </span>
                        ) : isPending ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            <Clock className="w-3.5 h-3.5" />
                            قيد المراجعة
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-400 border border-rose-500/30">
                            <XCircle className="w-3.5 h-3.5" />
                            فشل الدفع
                          </span>
                        )}
                      </td>

                      {/* Method */}
                      <td className="py-4 px-4 whitespace-nowrap text-xs text-white/80">
                        <span className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 font-medium">
                          {methodText}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-4 px-4 text-xs text-white/60 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-white/40" />
                          <span>{formattedDate}</span>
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
    </div>
  )
}
