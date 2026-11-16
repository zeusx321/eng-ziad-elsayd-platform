'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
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
  Menu,
  X,
} from 'lucide-react'
import { SignOutButton } from './SignOutButton'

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

export function AdminSidebar({ adminEmail, adminName }: AdminSidebarProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)

  const displayName = adminName || adminEmail?.split('@')[0] || 'مسؤول المنصة'

  const NavLinks = () => (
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
            onClick={() => setMobileOpen(false)}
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
        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors border border-transparent"
      >
        <div className="flex items-center gap-3">
          <GraduationCap className="w-4 h-4 shrink-0 text-white/40" />
          <span>لوحة الطالب</span>
        </div>
      </Link>
    </div>
  )

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-[#0B101B]/90 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Link href="/admin" className="flex items-center gap-2">
            <Image
              src="/images/logo.png"
              alt="Logo"
              width={70}
              height={22}
              style={{ width: 'auto' }}
              className="h-5 object-contain"
            />
            <span className="text-xs px-2 py-0.5 rounded-md bg-primary/10 border border-primary/30 text-primary font-bold">
              لوحة الإدارة
            </span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="p-2 rounded-lg bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="القائمة"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`fixed inset-y-0 right-0 z-50 w-72 bg-[#0B101B] border-l border-white/10 flex flex-col justify-between transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Top Header */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
            <Link href="/admin" className="flex items-center gap-3 group">
              <Image
                src="/images/logo.png"
                alt="Logo"
                width={85}
                height={26}
                style={{ width: 'auto' }}
                className="h-6 object-contain"
              />
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-bold tracking-tight">
                لوحة الإدارة
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-1 rounded-lg text-white/50 hover:text-white lg:hidden cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="px-4">
            <NavLinks />
          </div>
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-white/10 flex flex-col gap-3 bg-white/[0.02]">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-primary" />
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-bold text-white truncate leading-tight">
                {displayName}
              </span>
              <span className="text-[11px] text-primary/80 font-medium truncate">
                مسؤول منصة معتمد
              </span>
            </div>
          </div>

          <SignOutButton />
        </div>
      </aside>
    </>
  )
}
