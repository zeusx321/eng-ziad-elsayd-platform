'use client'

import React, { useTransition } from 'react'
import { LogOut, Loader2 } from 'lucide-react'
import { signOutAction } from '@/lib/auth/actions'

interface SignOutButtonProps {
  collapsed?: boolean
}

export function SignOutButton({ collapsed = false }: SignOutButtonProps) {
  const [isPending, startTransition] = useTransition()

  return (
    <button
      type="button"
      onClick={() => startTransition(() => signOutAction())}
      disabled={isPending}
      className={`flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm text-red-400/80 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200 cursor-pointer disabled:opacity-50 w-full ${
        collapsed ? 'justify-center' : 'justify-start'
      }`}
      title="تسجيل الخروج"
    >
      {isPending ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0 text-red-400" />
      ) : (
        <LogOut className="w-4 h-4 shrink-0" />
      )}
      {!collapsed && <span className="font-medium">تسجيل الخروج</span>}
    </button>
  )
}
