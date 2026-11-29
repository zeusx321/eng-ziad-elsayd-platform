import React from "react";
import {
  User,
  Mail,
  Phone,
  Calendar,
  GraduationCap,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import { requireStudent } from "@/lib/auth/require-student";
import { getStudentDashboardData } from "@/lib/student/dashboard-data";

export const dynamic = "force-dynamic";

export default async function StudentProfilePage() {
  const { user, supabase } = await requireStudent("/dashboard/profile");
  const data = await getStudentDashboardData(supabase, user);

  const { profile } = data;
  const joinedDate = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("ar-EG", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "غير محدد";

  return (
    <div className="flex flex-col gap-8 pb-12 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
          <User className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-white">
            الملف الشخصي
          </h1>
          <p className="text-xs sm:text-sm text-white/55">
            بيانات حسابك الأساسية ومعلومات التواصل المسجلة على المنصة
          </p>
        </div>
      </div>

      {/* Profile Header Card */}
      <div className="p-6 sm:p-7 rounded-3xl bg-[#111727] border border-white/10 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-primary/15 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <GraduationCap className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-extrabold text-white">
              {profile.full_name || "طالب كودكسا"}
            </h2>
            <p className="text-xs sm:text-sm text-white/60 font-mono" dir="ltr">
              {profile.email || "—"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-primary/10 border border-primary/30 text-primary">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{profile.role === "admin" ? "مسؤول" : "حساب طالب"}</span>
          </span>
        </div>
      </div>

      {/* Account Information Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 space-y-2">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Mail className="w-4 h-4 text-primary" />
            <span>البريد الإلكتروني</span>
          </div>
          <p className="text-sm font-bold text-white font-mono break-all" dir="ltr">
            {profile.email || "غير مسجل"}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 space-y-2">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Phone className="w-4 h-4 text-primary" />
            <span>رقم هاتف الطالب</span>
          </div>
          <p className="text-sm font-bold text-white font-mono" dir="ltr">
            {profile.phone || "غير مسجل"}
          </p>
        </div>

        {profile.parent_phone && (
          <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 space-y-2">
            <div className="flex items-center gap-2 text-xs text-white/50">
              <Phone className="w-4 h-4 text-primary" />
              <span>رقم ولي الأمر</span>
            </div>
            <p className="text-sm font-bold text-white font-mono" dir="ltr">
              {profile.parent_phone}
            </p>
          </div>
        )}

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 space-y-2">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Calendar className="w-4 h-4 text-primary" />
            <span>تاريخ الانضمام</span>
          </div>
          <p className="text-sm font-bold text-white">{joinedDate}</p>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 space-y-2">
          <div className="flex items-center gap-2 text-xs text-white/50">
            <BookOpen className="w-4 h-4 text-primary" />
            <span>الاشتراكات النشطة</span>
          </div>
          <p className="text-sm font-bold text-white">
            {data.activeSubscriptionsCount} اشتراك فعال حالياً
          </p>
        </div>
      </div>
    </div>
  );
}
