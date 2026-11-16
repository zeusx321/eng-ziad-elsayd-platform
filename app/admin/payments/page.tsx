import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import {
  PaymentsManagementClient,
  PaymentItem,
} from '@/components/admin/PaymentsManagementClient'
import { CreditCard, ChevronLeft, Wallet } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminPaymentsPage() {
  const { supabase } = await requireAdmin()

  // 1. Fetch payments
  const { data: paymentsData, error } = await supabase
    .from('payments')
    .select('id, subscription_id, amount, status, payment_method, created_at')
    .order('created_at', { ascending: false })
    .limit(300)

  const payments: PaymentItem[] = (paymentsData || []).map((p) => ({
    ...p,
    amount: Number(p.amount) || 0,
  }))

  return (
    <div className="flex flex-col gap-8 pb-12 max-w-7xl mx-auto">
      {/* Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Link
              href="/admin"
              className="hover:text-primary transition-colors font-medium"
            >
              لوحة التحكم
            </Link>
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="text-white font-semibold">المدفوعات والمعاملات</span>
          </div>

          <div className="flex items-center gap-3 mt-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                إدارة المدفوعات والمعاملات المالية
              </h1>
              <p className="text-xs text-white/50">
                سجل العمليات المالية، المبالغ المحصلة بالجنيه المصري وحالات الدفع
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Payments Client */}
      <PaymentsManagementClient initialPayments={payments} />
    </div>
  )
}
