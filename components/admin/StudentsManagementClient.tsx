'use client'

import React, { useState, useMemo } from 'react'
import Link from 'next/link'
import {
  Users,
  Search,
  Mail,
  Phone,
  Calendar,
  Shield,
  GraduationCap,
  CheckCircle2,
  BookOpen,
} from 'lucide-react'

export interface StudentProfile {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  role: string | null
  created_at?: string | null
  completed_lessons_count?: number
}

interface StudentsManagementClientProps {
  initialProfiles: StudentProfile[]
}

export function StudentsManagementClient({
  initialProfiles,
}: StudentsManagementClientProps) {
  const [searchTerm, setSearchTerm] = useState('')
  const [selectedRole, setSelectedRole] = useState<string>('all')

  const filteredStudents = useMemo(() => {
    return initialProfiles.filter((student) => {
      // Role filter
      if (selectedRole !== 'all') {
        const studentRole = student.role || 'student'
        if (studentRole !== selectedRole) return false
      }

      // Search term
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase().trim()
        const matchesName = student.full_name?.toLowerCase().includes(term)
        const matchesEmail = student.email?.toLowerCase().includes(term)
        const matchesPhone = student.phone?.includes(term)
        if (!matchesName && !matchesEmail && !matchesPhone) return false
      }

      return true
    })
  }, [initialProfiles, searchTerm, selectedRole])

  // Aggregate stats
  const totalStudents = initialProfiles.filter(
    (p) => (p.role || 'student') === 'student'
  ).length
  const totalAdmins = initialProfiles.filter((p) => p.role === 'admin').length

  return (
    <div className="flex flex-col gap-6">
      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-white/50 font-medium">إجمالي الطلاب المسجلين</span>
            <span className="text-2xl font-black text-white">
              {totalStudents.toLocaleString('ar-EG')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex items-center justify-between">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-white/50 font-medium">حسابات الإدارة</span>
            <span className="text-2xl font-black text-white">
              {totalAdmins.toLocaleString('ar-EG')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Shield className="w-6 h-6" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#111727] border border-white/10 flex items-center justify-between sm:col-span-2 lg:col-span-1">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-white/50 font-medium">إجمالي الحسابات بالمنصة</span>
            <span className="text-2xl font-black text-primary">
              {initialProfiles.length.toLocaleString('ar-EG')}
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/60">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[#111727] border border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-white/40 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="ابحث باسم الطالب أو البريد أو الهاتف..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 text-sm focus:outline-hidden focus:border-primary/60 transition-colors"
          />
        </div>

        {/* Role Selector */}
        <div className="flex items-center gap-3">
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white text-xs font-medium focus:border-primary/60 focus:outline-hidden cursor-pointer"
          >
            <option value="all" className="bg-[#111727] text-white">كل أنواع الحسابات</option>
            <option value="student" className="bg-[#111727] text-white">الطلاب فقط</option>
            <option value="admin" className="bg-[#111727] text-white">المسؤولين فقط</option>
          </select>

          {(searchTerm || selectedRole !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('')
                setSelectedRole('all')
              }}
              className="text-xs text-primary hover:underline px-2"
            >
              إعادة تعيين
            </button>
          )}
        </div>
      </div>

      {/* Students Table or Empty State */}
      {filteredStudents.length === 0 ? (
        <div className="p-12 rounded-2xl bg-[#111727] border border-white/10 text-center flex flex-col items-center justify-center gap-3">
          <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center text-white/40 text-xl">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">لا توجد حسابات مطابقة للبحث</h3>
          <p className="text-xs text-white/50 max-w-sm">
            جرب تعديل مصطلح البحث أو الفلتر لعرض الطلاب والحسابات المسجلة.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[#111727] border border-white/10 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead>
                <tr className="border-b border-white/10 text-white/50 text-xs bg-white/[0.02]">
                  <th className="py-4 px-5 font-semibold">الطالب</th>
                  <th className="py-4 px-4 font-semibold">البريد الإلكتروني</th>
                  <th className="py-4 px-4 font-semibold">رقم الهاتف</th>
                  <th className="py-4 px-4 font-semibold">النوع</th>
                  <th className="py-4 px-4 font-semibold">تاريخ الانضمام</th>
                  <th className="py-4 px-4 font-semibold text-center">الدروس المكتملة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredStudents.map((student) => {
                  const isAdmin = student.role === 'admin'
                  const initials =
                    student.full_name
                      ?.split(' ')
                      .slice(0, 2)
                      .map((n) => n[0])
                      .join('') || 'ط'

                  const formattedDate = student.created_at
                    ? new Date(student.created_at).toLocaleDateString('ar-EG', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : 'غير محدد'

                  return (
                    <tr
                      key={student.id}
                      className="hover:bg-white/[0.02] transition-colors"
                    >
                      {/* Name & Avatar */}
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-bold text-white text-xs shrink-0">
                            {initials}
                          </div>
                          <div className="flex flex-col">
                            <span className="font-bold text-white text-sm">
                              {student.full_name || 'طالب بدون اسم'}
                            </span>
                            <span className="text-[11px] font-mono text-white/35">
                              {student.id.slice(0, 8)}...
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-4 px-4 text-xs font-mono text-white/80">
                        {student.email ? (
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-white/40" />
                            <span>{student.email}</span>
                          </div>
                        ) : (
                          <span className="text-white/30">غير مسجل</span>
                        )}
                      </td>

                      {/* Phone */}
                      <td className="py-4 px-4 text-xs font-mono text-white/80">
                        {student.phone ? (
                          <div className="flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-white/40" />
                            <span dir="ltr">{student.phone}</span>
                          </div>
                        ) : (
                          <span className="text-white/30">غير مسجل</span>
                        )}
                      </td>

                      {/* Role Badge */}
                      <td className="py-4 px-4 whitespace-nowrap">
                        {isAdmin ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            <Shield className="w-3 h-3" />
                            مسؤول منصة
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-white/5 text-white/70 border border-white/10">
                            <GraduationCap className="w-3 h-3 text-primary" />
                            طالب
                          </span>
                        )}
                      </td>

                      {/* Joined Date */}
                      <td className="py-4 px-4 text-xs text-white/60 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-white/40" />
                          <span>{formattedDate}</span>
                        </div>
                      </td>

                      {/* Completed Lessons */}
                      <td className="py-4 px-4 text-center whitespace-nowrap">
                        <span className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/30 text-primary font-bold text-xs">
                          {student.completed_lessons_count ?? 0} درس
                        </span>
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
  )
}
