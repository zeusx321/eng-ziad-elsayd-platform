'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  LayoutDashboard,
  BookOpen,
  CreditCard,
  Video,
  Users,
  Wallet,
  ExternalLink,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react'
import { SignOutButton } from './SignOutButton'
import { DashboardSidebarShell } from '@/components/shared/DashboardSidebarShell'

interface AdminSidebarProps {
  adminEmail?: string
  adminName?: string
}

interface NavItem {
  label: string
  href: string
  icon: React.ComponentType<{ className?: string }>
  badge?: string
  disabled?: boolean
  description?: string
}

const mainNavItems: NavItem[] = [
  {
    label: 'نظرة عامة',
    href: '/admin',
    icon: LayoutDashboard,
  },
  {
    label: 'إدارة الكورسات',
    href: '/admin/courses',
    icon: BookOpen,
  },
  {
    label: 'خطط الاشتراك والأسعار',
    href: '/admin/plans',
    icon: CreditCard,
  },
  {
    label: 'محتوى الدروس والفيديوهات',
    href: '/admin/lessons',
    icon: Video,
  },
  {
    label: 'الطلاب والمسجلين',
    href: '/admin/students',
    icon: Users,
  },
  {
    label: 'المدفوعات والمعاملات',
    href: '/admin/payments',
    icon: Wallet,
  },
]

interface AdminNavLinksProps {
  pathname: string
  onNavigate: () => void
}

function AdminNavLinks({ pathname, onNavigate }: AdminNavLinksProps) {
  return (
    <div className="flex flex-col gap-1.5 py-4">
      <span className="px-3 text-[11px] font-bold text-white/40 uppercase tracking-wider mb-1">
        إدارة المنصة
      </span>
      {mainNavItems.map((item) => {
        const Icon = item.icon
        const isActive =
          item.href === '/admin'
            ? pathname === '/admin'
            : pathname.startsWith(item.href)

        if (item.disabled) {
          return (
            <div
              key={item.label}
              className="group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/35 bg-white/[0.02] cursor-not-allowed select-none"
              title={item.description || 'هذه الميزة قيد التطوير'}
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0 text-white/30" />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-white/50 font-normal">
                  {item.badge}
                </span>
              )}
            </div>
          )
        }

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
              isActive
                ? 'bg-primary/15 text-primary border border-primary/30 font-semibold shadow-[0_0_15px_rgba(46,206,149,0.15)]'
                : 'text-white/70 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-primary' : 'text-white/50 group-hover:text-white'
                }`}
              />
              <span>{item.label}</span>
            </div>
          </Link>
        )
      })}

      <div className="my-3 border-t border-white/10" />

      <span className="px-3 text-[11px] font-bold text-white/40 uppercase tracking-wider mb-1">
        روابط سريعة
      </span>

      <Link
        href="/"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors border border-transparent"
      >
        <div className="flex items-center gap-3">
          <ExternalLink className="w-4 h-4 shrink-0 text-white/40" />
          <span>الموقع الرئيسي</span>
        </div>
      </Link>

      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors border border-transparent"
      >
        <div className="flex items-center gap-3">
          <GraduationCap className="w-4 h-4 shrink-0 text-white/40" />
          <span>لوحة الطالب</span>
        </div>
      </Link>
    </div>
  )
}

export function AdminSidebar({ adminEmail, adminName }: AdminSidebarProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const displayName = adminName || adminEmail?.split('@')[0] || 'مسؤول المنصة'

  return (
    <DashboardSidebarShell
      homeHref="/admin"
      badgeLabel="لوحة الإدارة"
      logoAlt="Logo"
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      userIcon={<ShieldCheck className="w-5 h-5 text-primary" />}
      displayName={displayName}
      subtitle="مسؤول منصة معتمد"
      subtitleClassName="text-[11px] text-primary/80 font-medium truncate"
      footerAction={<SignOutButton />}
    >
      <AdminNavLinks
        pathname={pathname}
        onNavigate={() => setMobileOpen(false)}
      />
    </DashboardSidebarShell>
  )
}
