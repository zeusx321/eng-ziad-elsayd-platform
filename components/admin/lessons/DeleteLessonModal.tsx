'use client'

import React from 'react'
import { AdminLessonItem } from '@/types'
import { AlertTriangle, Loader2 } from 'lucide-react'

interface DeleteLessonModalProps {
  lesson: AdminLessonItem | null
  isPending: boolean
  error: string | null
  onCancel: () => void
  onConfirm: () => void
}

export function DeleteLessonModal({
  lesson,
  isPending,
  error,
  onCancel,
  onConfirm,
}: DeleteLessonModalProps) {
  if (!lesson) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-lesson-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#111727] border border-rose-500/30 p-6 flex flex-col gap-4 shadow-2xl">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
          </div>
          <div className="flex flex-col gap-1 flex-1">
            <h3
              id="delete-lesson-title"
              className="text-base font-bold text-white"
            >
              تأكيد حذف الدرس
            </h3>
            <p className="text-xs text-white/60 leading-relaxed">
              هل أنت متأكد من حذف الدرس:
              <span className="font-bold text-white block mt-1">
                &ldquo;{lesson.title}&rdquo; (الدرس رقم {lesson.lesson_number})
              </span>
            </p>
            {error && (
              <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5 mt-2">
                {error}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
          <button
            type="button"
            onClick={onCancel}
            disabled={isPending}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-white/80 text-xs font-semibold cursor-pointer"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition-all shadow-lg shadow-rose-600/30 cursor-pointer disabled:opacity-50"
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>نعم، تأكيد الحذف</span>
          </button>
        </div>
      </div>
    </div>
  )
}
