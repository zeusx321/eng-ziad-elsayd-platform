import React from 'react'
import { requireAdmin } from '@/lib/auth/require-admin'
import { AdminSidebar } from '@/components/admin/AdminSidebar'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'لوحة تحكم الإدارة | م. زياد السيد',
  description: 'لوحة تحكم إدارة منصة المهندس زياد السيد لتعليم البرمجة.',
  robots: 'noindex, nofollow',
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Enforce server-side authorization guard for all /admin routes
  const { user } = await requireAdmin()

  const adminName =
    (user.user_metadata?.full_name as string) ||
    (user.user_metadata?.name as string) ||
    undefined

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B101B] text-[#F0FDF4] flex flex-col lg:flex-row font-sans">
      <AdminSidebar adminEmail={user.email} adminName={adminName} />
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  )
}
