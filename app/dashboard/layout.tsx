import React from "react";
import type { Metadata } from "next";
import { getStudentSession } from "@/lib/auth/require-student";
import { StudentSidebar } from "@/components/dashboard/StudentSidebar";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "لوحة الطالب - م. زياد السيد",
  description:
    "لوحة تحكم الطالب لمتابعة الدروس، الكورسات المشترك بها، ونتائج التقييمات على منصة م. زياد السيد.",
  robots: "noindex, nofollow",
};

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, supabase } = await getStudentSession();

  // Individual pages handle exact redirect URLs (e.g. preserving ?lesson=...),
  // so unauthenticated requests never see the authenticated sidebar shell.
  if (!user) {
    return <>{children}</>;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name")
    .eq("id", user.id)
    .maybeSingle();

  const studentName =
    profile?.full_name ||
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    null;

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-[#0B101B] text-[#F0FDF4] flex flex-col lg:flex-row font-sans selection:bg-[#2ECE95]/30 selection:text-white"
    >
      <StudentSidebar studentName={studentName} studentEmail={user.email} />
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
