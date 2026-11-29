"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  BookOpen,
  Award,
  User,
  Compass,
  ExternalLink,
  GraduationCap,
} from "lucide-react";
import { SignOutButton } from "@/components/admin/SignOutButton";
import { DashboardSidebarShell } from "@/components/shared/DashboardSidebarShell";

interface StudentSidebarProps {
  studentName?: string | null;
  studentEmail?: string | null;
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const studentNavItems: NavItem[] = [
  {
    label: "الرئيسية",
    href: "/dashboard",
    icon: Home,
  },
  {
    label: "كورساتي",
    href: "/dashboard/courses",
    icon: BookOpen,
  },
  {
    label: "نتائجي",
    href: "/dashboard/results",
    icon: Award,
  },
  {
    label: "الملف الشخصي",
    href: "/dashboard/profile",
    icon: User,
  },
];

interface StudentNavLinksProps {
  pathname: string;
  onNavigate: () => void;
}

function StudentNavLinks({ pathname, onNavigate }: StudentNavLinksProps) {
  return (
    <div className="flex flex-col gap-1.5 py-4">
      <span className="px-3 text-[11px] font-bold text-white/40 uppercase tracking-wider mb-1">
        مساحة الطالب
      </span>
      {studentNavItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
              isActive
                ? "bg-primary/15 text-primary border border-primary/30 font-semibold shadow-[0_0_15px_rgba(46,206,149,0.15)]"
                : "text-white/70 hover:text-white hover:bg-white/5 border border-transparent"
            }`}
          >
            <div className="flex items-center gap-3">
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? "text-primary"
                    : "text-white/50 group-hover:text-white"
                }`}
              />
              <span>{item.label}</span>
            </div>
          </Link>
        );
      })}

      <div className="my-3 border-t border-white/10" />

      <span className="px-3 text-[11px] font-bold text-white/40 uppercase tracking-wider mb-1">
        روابط سريعة
      </span>

      <Link
        href="/courses"
        onClick={onNavigate}
        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors border border-transparent"
      >
        <div className="flex items-center gap-3">
          <Compass className="w-4 h-4 shrink-0 text-white/40" />
          <span>تصفح الكورسات</span>
        </div>
      </Link>

      <Link
        href="/"
        onClick={onNavigate}
        className="flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 transition-colors border border-transparent"
      >
        <div className="flex items-center gap-3">
          <ExternalLink className="w-4 h-4 shrink-0 text-white/40" />
          <span>الموقع الرئيسي</span>
        </div>
      </Link>
    </div>
  );
}

export function StudentSidebar({
  studentName,
  studentEmail,
}: StudentSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const displayName =
    studentName?.trim() || studentEmail?.split("@")[0] || "طالب كودكسا";

  return (
    <DashboardSidebarShell
      homeHref="/dashboard"
      badgeLabel="لوحة الطالب"
      logoAlt="Eng. Ziad Elsayd Logo"
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      userIcon={<GraduationCap className="w-5 h-5 text-primary" />}
      displayName={displayName}
      subtitle={studentEmail || "حساب طالب"}
      footerAction={<SignOutButton />}
    >
      <StudentNavLinks
        pathname={pathname}
        onNavigate={() => setMobileOpen(false)}
      />
    </DashboardSidebarShell>
  );
}
