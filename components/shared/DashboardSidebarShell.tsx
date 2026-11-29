"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { Menu, X } from "lucide-react";

interface DashboardSidebarShellProps {
  homeHref: string;
  badgeLabel: string;
  logoAlt: string;
  mobileOpen: boolean;
  onMobileOpenChange: (open: boolean) => void;
  userIcon: React.ReactNode;
  displayName: string;
  subtitle: string;
  subtitleClassName?: string;
  footerAction: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardSidebarShell({
  homeHref,
  badgeLabel,
  logoAlt,
  mobileOpen,
  onMobileOpenChange,
  userIcon,
  displayName,
  subtitle,
  subtitleClassName = "text-[11px] text-white/50 truncate",
  footerAction,
  children,
}: DashboardSidebarShellProps) {
  return (
    <>
      {/* Mobile Top Bar */}
      <header className="lg:hidden sticky top-0 z-40 flex items-center justify-between px-4 py-3 bg-[#0B101B]/90 backdrop-blur-md border-b border-white/10">
        <div className="flex items-center gap-2.5">
          <Link href={homeHref} className="flex items-center gap-2">
            <Image
              src="/images/logo.png"
              alt={logoAlt}
              width={70}
              height={22}
              style={{ width: "auto" }}
              className="h-5 object-contain"
            />
            <span className="text-xs px-2 py-0.5 rounded-md bg-primary/10 border border-primary/30 text-primary font-bold">
              {badgeLabel}
            </span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => onMobileOpenChange(!mobileOpen)}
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
          onClick={() => onMobileOpenChange(false)}
        />
      )}

      {/* Fixed / Sticky Full-Viewport Sidebar */}
      <aside
        className={`fixed top-0 right-0 z-50 w-72 h-dvh bg-[#0B101B] border-l border-white/10 flex flex-col transition-transform duration-300 ease-in-out lg:sticky lg:top-0 lg:self-start lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Top Logo Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-5 border-b border-white/10">
          <Link href={homeHref} className="flex items-center gap-3 group">
            <Image
              src="/images/logo.png"
              alt={logoAlt}
              width={85}
              height={26}
              style={{ width: "auto" }}
              className="h-6 object-contain"
            />
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-primary/10 border border-primary/30 text-primary font-bold tracking-tight">
              {badgeLabel}
            </span>
          </Link>

          <button
            type="button"
            onClick={() => onMobileOpenChange(false)}
            className="p-1 rounded-lg text-white/50 hover:text-white lg:hidden cursor-pointer"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Navigation Area */}
        <nav className="flex-1 min-h-0 overflow-y-auto px-4">
          {children}
        </nav>

        {/* Pinned User Card & Logout Footer */}
        <div className="mt-auto shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-white/10 flex flex-col gap-3 bg-white/[0.02]">
          <div className="flex items-center gap-3 px-2 py-1">
            <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center shrink-0">
              {userIcon}
            </div>
            <div className="flex flex-col min-w-0 flex-1">
              <span className="text-sm font-bold text-white truncate leading-tight">
                {displayName}
              </span>
              <span className={subtitleClassName}>{subtitle}</span>
            </div>
          </div>

          {footerAction}
        </div>
      </aside>
    </>
  );
}
