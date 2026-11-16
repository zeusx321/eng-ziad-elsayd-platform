"use client";

import React from "react";
import Link from "next/link";
import { FileText, Download, Lock, LogIn, Clock } from "lucide-react";

interface ResourceCardProps {
  title: string;
  description: string;
  badgeText: string;
  isFreeUnit: boolean;
  hasAccess: boolean;
  isAuthenticated: boolean;
  isArabic: boolean;
  returnUrl: string;
  courseSlug: string;
}

export default function ResourceCard({
  title,
  description,
  badgeText,
  isFreeUnit,
  hasAccess,
  isAuthenticated,
  isArabic,
  returnUrl,
  courseSlug,
}: ResourceCardProps) {
  const isAccessible = isFreeUnit || hasAccess;

  return (
    <div className="bg-[#111727] rounded-3xl border border-white/10 p-5 sm:p-6 shadow-xl flex flex-col justify-between gap-5 relative overflow-hidden group hover:border-white/20 transition-all duration-300">
      {/* Top Header */}
      <div>
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0 shadow-md">
            <FileText className="w-6 h-6" />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/70">
              {badgeText}
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-500/15 text-red-400 font-semibold uppercase">
              PDF
            </span>
          </div>
        </div>

        <h3 className="text-base sm:text-lg font-bold text-white mb-1.5 leading-snug group-hover:text-primary transition-colors">
          {title}
        </h3>

        <p className="text-xs sm:text-sm text-white/60 leading-relaxed">
          {description}
        </p>
      </div>

      {/* Action Area based on Auth and Plan state */}
      <div className="pt-3 border-t border-white/5">
        {!isAccessible ? (
          /* Locked for paid unit without subscription */
          <div className="space-y-2">
            <Link
              href={`/courses/${courseSlug}`}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 flex items-center justify-center gap-2 transition-all"
            >
              <Lock className="w-4 h-4" />
              <span>{isArabic ? "مخصص للمشتركين" : "Requires Subscription"}</span>
            </Link>
            <p className="text-[11px] text-white/40 text-center">
              {isArabic
                ? "اشترك لفتح جميع مذكرات وملفات الوحدة"
                : "Subscribe to unlock all unit study files"}
            </p>
          </div>
        ) : !isAuthenticated ? (
          /* Needs Login first */
          <div className="space-y-2">
            <Link
              href={`/login?returnUrl=${encodeURIComponent(returnUrl)}`}
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-primary hover:bg-[#28b885] text-[#0B101B] flex items-center justify-center gap-2 transition-all shadow-[0_0_15px_rgba(46,206,149,0.25)] active:scale-[0.99]"
            >
              <LogIn className="w-4 h-4" />
              <span>{isArabic ? "تسجيل الدخول للتحميل" : "Log In to Access"}</span>
            </Link>
            <p className="text-[11px] text-white/50 text-center">
              {isArabic
                ? "سجل دخولك بحسابك للوصول المباشر للملف"
                : "Log in with your account to access file"}
            </p>
          </div>
        ) : (
          /* Authenticated user: In Phase 1, secure download is in progress (no fake files) */
          <div className="space-y-2">
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-bold bg-white/5 border border-white/10 text-white/50 flex items-center justify-center gap-2 cursor-not-allowed select-none"
            >
              <Clock className="w-4 h-4 text-primary" />
              <span>{isArabic ? "الملف قيد الرفع والاعتماد" : "File Upload in Progress"}</span>
            </button>
            <p className="text-[11px] text-primary/80 text-center flex items-center justify-center gap-1">
              <Download className="w-3 h-3" />
              <span>{isArabic ? "سيتاح التحميل المباشر قريباً" : "Direct download available soon"}</span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

