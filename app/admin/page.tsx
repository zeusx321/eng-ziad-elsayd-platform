import React from 'react'
import Link from 'next/link'
import { requireAdmin } from '@/lib/auth/require-admin'
import { gradeLabels, trackLabels } from '@/constants'
import {
  BookOpen,
  CheckCircle2,
  CreditCard,
  Video,
  ArrowLeft,
  ExternalLink,
  ShieldCheck,
  AlertCircle,
  Clock,
  Layers,
  Sparkles,
  Users,
  Wallet,
  Pencil,
  Plus,
} from 'lucide-react'

export const dynamic = 'force-dynamic'

interface CourseRow {
  id: string
  title: string
  slug: string
  grade: string
  track: string
  price: number | string
  is_published: boolean
  created_at: string
}

export default async function AdminDashboardPage() {
  const { user, supabase } = await requireAdmin()

  const adminName =
    (user.user_metadata?.full_name as string) ||
    (user.user_metadata?.name as string) ||
    user.email?.split('@')[0] ||
    'المسؤول'

  // Safely query counts in parallel with individual error resilience
  const [coursesRes, plansRes, lessonsRes, profilesRes, paymentsRes] =
    await Promise.allSettled([
      supabase
        .from('courses')
        .select(
          'id, title, slug, grade, track, price, is_published, created_at',
          { count: 'exact' }
        )
        .order('created_at', { ascending: false }),
      supabase.from('course_plans').select('id', { count: 'exact', head: true }),
      supabase.from('lessons').select('id', { count: 'exact', head: true }),
      supabase
        .from('profiles')
        .select('id, role', { count: 'exact' }),
      supabase
        .from('payments')
        .select('id, amount, status', { count: 'exact' }),
    ])

  // 1. Courses
  let courses: CourseRow[] = []
  let totalCoursesCount: number | null = null
  let coursesError: string | null = null

  if (coursesRes.status === 'fulfilled') {
    if (coursesRes.value.error) {
      coursesError = coursesRes.value.error.message
    } else {
      courses = (coursesRes.value.data as CourseRow[]) || []
      totalCoursesCount = coursesRes.value.count ?? courses.length
    }
  } else {
    coursesError = 'تعذر الاتصال بجدول الكورسات'
  }

  const publishedCoursesCount = courses.filter((c) => c.is_published).length
  const draftCoursesCount = courses.filter((c) => !c.is_published).length

  // 2. Plans
  let plansCount: number | null = null
  let plansError: string | null = null
  if (plansRes.status === 'fulfilled') {
    if (plansRes.value.error) {
      plansError = plansRes.value.error.message
    } else {
      plansCount = plansRes.value.count ?? 0
    }
  } else {
    plansError = 'تعذر الاتصال بجدول خطط الاشتراك'
  }

  // 3. Lessons
  let lessonsCount: number | null = null
  let lessonsError: string | null = null
  if (lessonsRes.status === 'fulfilled') {
    if (lessonsRes.value.error) {
      lessonsError = lessonsRes.value.error.message
    } else {
      lessonsCount = lessonsRes.value.count ?? 0
    }
  } else {
    lessonsError = 'تعذر الاتصال بجدول الدروس'
  }

  // 4. Profiles / Students
  let studentsCount: number = 0
  if (profilesRes.status === 'fulfilled' && !profilesRes.value.error) {
    const profiles = profilesRes.value.data || []
    studentsCount = profiles.filter((p) => (p.role || 'student') === 'student').length
  }

  // 5. Payments & Revenue
  let totalRevenue: number = 0
  let pendingPaymentsCount: number = 0
  let completedPaymentsCount: number = 0
  if (paymentsRes.status === 'fulfilled' && !paymentsRes.value.error) {
    const payments = paymentsRes.value.data || []
    payments.forEach((p) => {
      if (p.status === 'completed') {
        totalRevenue += Number(p.amount) || 0
        completedPaymentsCount++
      } else if (p.status === 'pending') {
        pendingPaymentsCount++
      }
    })
  }

  return (
    <div className="flex flex-col gap-8 pb-12">
      {/* ── Welcome Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 sm:p-7 rounded-3xl bg-gradient-to-l from-[#111727] via-[#111727]/90 to-[#0F1626] border border-white/10 shadow-xl">
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-bold">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
              لوحة الإدارة الآمنة
            </span>
            <span className="text-xs text-white/50">
              {new Date().toLocaleDateString('ar-EG', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            مرحباً بك، {adminName} 👋
          </h1>
          <p className="text-sm sm:text-base text-white/60 leading-relaxed max-w-2xl">
            أهلاً بك في لوحة تحكم منصة م. زياد السيد. يمكنك من هنا متابعة وإدارة الكورسات، خطط الاشتراكات، الحصص والفيديوهات، والطلاب المسجلين.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/admin/courses/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary hover:bg-primary/90 text-[#0B101B] font-bold text-sm transition-all duration-200 shadow-md shadow-primary/20 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>كورس جديد</span>
          </Link>
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-white/20 hover:border-white/40 text-white text-sm font-medium transition-colors"
          >
            <ExternalLink className="w-4 h-4 text-white/60" />
            <span className="hidden sm:inline">الموقع</span>
          </Link>
        </div>
      </div>

      {/* ── Summary Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {/* Total Courses */}
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">إجمالي الكورسات</span>
            <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-extrabold text-white">
              {totalCoursesCount ?? 0}
            </span>
            <span className="text-[11px] text-white/40">مسجلة في المنصة</span>
          </div>
        </div>

        {/* Published Courses */}
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">منشور / مسودة</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-extrabold text-emerald-400">
              {publishedCoursesCount}{' '}
              <span className="text-xs font-normal text-white/40">
                / {draftCoursesCount} مسودة
              </span>
            </span>
            <span className="text-[11px] text-white/40">معروض للطلاب</span>
          </div>
        </div>

        {/* Subscription Plans */}
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">خطط الاشتراك</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-extrabold text-white">
              {plansCount ?? 0}
            </span>
            <span className="text-[11px] text-white/40">شهرية وفصلية</span>
          </div>
        </div>

        {/* Lessons Count */}
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">إجمالي الدروس</span>
            <div className="w-8 h-8 rounded-lg bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400">
              <Video className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-extrabold text-white">
              {lessonsCount ?? 0}
            </span>
            <span className="text-[11px] text-white/40">حصة وفيديو</span>
          </div>
        </div>

        {/* Students Count */}
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">الطلاب المسجلين</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-2xl font-extrabold text-white">
              {studentsCount.toLocaleString('ar-EG')}
            </span>
            <span className="text-[11px] text-white/40">حساب طالب نشط</span>
          </div>
        </div>

        {/* Revenue */}
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-white/60">الإيرادات المكتملة</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-primary">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-black text-primary">
              {totalRevenue.toLocaleString('ar-EG')}{' '}
              <span className="text-[10px] font-normal text-white/50">ج.م</span>
            </span>
            <span className="text-[11px] text-white/40">
              {completedPaymentsCount} عملية ناجحة
            </span>
          </div>
        </div>
      </div>

      {/* ── Section: Management Hub ── */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" />
            أقسام إدارة المنصة
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card: Courses */}
          <Link
            href="/admin/courses"
            className="group p-5 rounded-2xl bg-[#111727] border border-white/10 hover:border-primary/50 transition-all duration-300 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/25 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-primary transition-colors">
                إدارة الكورسات
              </h3>
              <p className="text-xs text-white/60 leading-relaxed">
                استعراض الكورسات، إنشاء كورس جديد، تعديل الأسعار، وحالة النشر.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <span>فتح الكورسات</span>
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
            </div>
          </Link>

          {/* Card: Plans */}
          <Link
            href="/admin/plans"
            className="group p-5 rounded-2xl bg-[#111727] border border-white/10 hover:border-primary/50 transition-all duration-300 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-center justify-center text-blue-400 group-hover:scale-105 transition-transform">
                <CreditCard className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-primary transition-colors">
                خطط الاشتراك والأسعار
              </h3>
              <p className="text-xs text-white/60 leading-relaxed">
                تحديد اشتراكات الشهر (170 ج.م) والترم (370 ج.م) وربطها بالكورسات.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <span>فتح خطط الاشتراك</span>
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
            </div>
          </Link>

          {/* Card: Lessons */}
          <Link
            href="/admin/lessons"
            className="group p-5 rounded-2xl bg-[#111727] border border-white/10 hover:border-primary/50 transition-all duration-300 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400 group-hover:scale-105 transition-transform">
                <Video className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-primary transition-colors">
                محتوى الدروس والفيديوهات
              </h3>
              <p className="text-xs text-white/60 leading-relaxed">
                إضافة الحصص، ترتيبها، فحص روابط الفيديوهات ومعاينتها.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <span>فتح الدروس</span>
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
            </div>
          </Link>

          {/* Card: Students */}
          <Link
            href="/admin/students"
            className="group p-5 rounded-2xl bg-[#111727] border border-white/10 hover:border-primary/50 transition-all duration-300 flex flex-col justify-between gap-4"
          >
            <div className="flex flex-col gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-white group-hover:text-primary transition-colors">
                دليل الطلاب
              </h3>
              <p className="text-xs text-white/60 leading-relaxed">
                البحث عن الطلاب، بيانات التواصل ومتابعة الدروس المكتملة.
              </p>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
              <span>فتح دليل الطلاب</span>
              <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
            </div>
          </Link>
        </div>
      </div>

      {/* ── Section: Recent Courses ── */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            أحدث الكورسات المسجلة
          </h2>
          {courses.length > 0 && (
            <Link
              href="/admin/courses"
              className="text-xs text-primary hover:text-primary/80 font-semibold transition-colors flex items-center gap-1"
            >
              <span>عرض جميع الكورسات ({courses.length})</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {courses.length === 0 ? (
          <div className="p-8 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
            <p className="text-sm text-white/50">لا توجد كورسات مسجلة حتى الآن.</p>
            <Link
              href="/admin/courses/new"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-[#0B101B] font-bold text-xs"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة كورس جديد</span>
            </Link>
          </div>
        ) : (
          <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                    <th className="py-3.5 px-4 font-semibold">الكورس</th>
                    <th className="py-3.5 px-4 font-semibold">المرحلة</th>
                    <th className="py-3.5 px-4 font-semibold">المسار</th>
                    <th className="py-3.5 px-4 font-semibold">السعر</th>
                    <th className="py-3.5 px-4 font-semibold">الحالة</th>
                    <th className="py-3.5 px-4 font-semibold text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {courses.slice(0, 5).map((course) => {
                    const gradeText =
                      (gradeLabels as Record<string, string>)[course.grade] || course.grade
                    const trackText =
                      (trackLabels as Record<string, string>)[course.track] || course.track
                    const priceText =
                      typeof course.price === 'number'
                        ? course.price.toLocaleString('ar-EG')
                        : course.price

                    return (
                      <tr
                        key={course.id}
                        className="hover:bg-white/[0.02] transition-colors"
                      >
                        <td className="py-3 px-4">
                          <Link
                            href={`/admin/courses/${course.id}`}
                            className="font-bold text-white hover:text-primary transition-colors"
                          >
                            {course.title}
                          </Link>
                        </td>
                        <td className="py-3 px-4 text-xs text-white/70">
                          {gradeText}
                        </td>
                        <td className="py-3 px-4 text-xs text-white/70">
                          {trackText}
                        </td>
                        <td className="py-3 px-4 text-xs font-bold text-primary">
                          {priceText} ج.م
                        </td>
                        <td className="py-3 px-4">
                          {course.is_published ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/25">
                              منشور
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/25">
                              مسودة
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <Link
                            href={`/admin/courses/${course.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-white/80 hover:text-white transition-colors"
                          >
                            <Pencil className="w-3 h-3 text-primary" />
                            <span>تعديل</span>
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* ── Security & Verification Status Card ── */}
      <div className="p-6 rounded-2xl bg-[#111727] border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-bold text-white">
              حماية الصلاحيات مفعلة (Server-Side Admin RLS Verification)
            </span>
            <span className="text-xs text-white/60">
              يتم التحقق من معرّف الحساب في جدول <code className="text-primary font-mono">public.admin_users</code> مع كل طلب وتحديث بيانات.
            </span>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full bg-primary/15 text-primary border border-primary/30 text-xs font-bold whitespace-nowrap">
          مؤمن ومحمي بنجاح ✓
        </span>
      </div>
    </div>
  )
}
