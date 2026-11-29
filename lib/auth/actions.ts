'use server'

import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { resolveAuthenticatedUserRole } from '@/lib/auth/require-admin'
import { resolveRoleAwarePostAuthRedirect } from '@/lib/auth/redirects'

export type PostLoginRedirectResult =
  | { ok: true; destination: string }
  | { ok: false; error: string }

/**
 * Resolves the post-login redirect destination on the server using `public.admin_users`.
 * Returns an explicit error instead of misclassifying a user when the authorization query fails.
 */
export async function resolvePostLoginRedirectAction(
  requestedDestination?: string | null
): Promise<PostLoginRedirectResult> {
  const roleResult = await resolveAuthenticatedUserRole()

  if (roleResult.status === 'unauthenticated') {
    return {
      ok: false,
      error: 'تعذر التحقق من جلسة تسجيل الدخول. يرجى المحاولة مرة أخرى.',
    }
  }

  if (roleResult.status === 'error') {
    console.error(
      `[resolvePostLoginRedirectAction] Role check failed for user ${roleResult.user.id}:`,
      roleResult.error
    )
    return {
      ok: false,
      error:
        'تعذر التحقق من صلاحيات الحساب حالياً بسبب خطأ في الاتصال. يرجى المحاولة مرة أخرى.',
    }
  }

  return {
    ok: true,
    destination: resolveRoleAwarePostAuthRedirect(
      roleResult.status,
      requestedDestination
    ),
  }
}

/**
 * Server action to securely log out the current user and redirect to /login.
 */
export async function signOutAction() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}
