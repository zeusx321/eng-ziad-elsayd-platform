"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { User, LogIn, BookOpen } from "lucide-react";

interface ResourcesNavbarProps {
  isArabic: boolean;
  isAuthenticated: boolean;
  returnUrl: string;
}

export default function ResourcesNavbar({
  isArabic,
  isAuthenticated,
  returnUrl,
}: ResourcesNavbarProps) {
  return (
    <header className="fixed top-3 sm:top-5 left-0 right-0 z-50 flex justify-center items-center pointer-events-none px-3">
      <div className="pointer-events-auto relative w-[900px] h-[72px] sm:h-[80px] bg-[#0E1524]/85 backdrop-blur-md max-w-[calc(100vw-24px)] rounded-full flex items-center justify-between px-5 sm:px-8 border border-white/10 shadow-2xl transition-all duration-300">
        {/* Brand Logo */}
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 transition-transform duration-200 active:scale-95 group"
            aria-label={isArabic ? "الرئيسية" : "Home"}
          >
            <div className="relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center">
              <Image
                src="/images/logo.png"
                alt="Eng. Ziad Elsayd Logo"
                width={36}
                height={36}
                priority
                className="object-contain brightness-110 drop-shadow-[0_2px_8px_rgba(255,255,255,0.2)]"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-sm sm:text-base font-extrabold text-white tracking-tight leading-tight group-hover:text-primary transition-colors">
                {isArabic ? "م. زياد السيد" : "Eng. Ziad El-Sayed"}
              </span>
              <span className="text-[10px] text-white/50 tracking-wider">
                {isArabic ? "حقيبة الدرس التعليمية" : "Lesson Kit"}
              </span>
            </div>
          </Link>
        </div>

        {/* Navigation Action Buttons */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/courses"
            className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-white/80 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all"
          >
            <BookOpen className="w-3.5 h-3.5 text-primary" />
            <span>{isArabic ? "جميع الكورسات" : "All Courses"}</span>
          </Link>

          {isAuthenticated ? (
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-4 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold text-white bg-white/10 hover:bg-white/15 border border-white/20 transition-all active:scale-95 shadow-inner"
            >
              <User className="w-4 h-4 text-primary" />
              <span>{isArabic ? "لوحة التحكم" : "Dashboard"}</span>
            </Link>
          ) : (
            <Link
              href={`/login?returnUrl=${encodeURIComponent(returnUrl)}`}
              className="inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#0B101B] bg-primary hover:bg-[#28b885] transition-all active:scale-95 shadow-[0_0_18px_rgba(46,206,149,0.3)]"
            >
              <LogIn className="w-4 h-4" />
              <span>{isArabic ? "تسجيل الدخول" : "Log In"}</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

