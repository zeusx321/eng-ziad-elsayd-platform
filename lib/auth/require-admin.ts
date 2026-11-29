import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import {
  resolvePostAuthRedirect,
  resolveRoleAwarePostAuthRedirect,
} from '@/lib/auth/redirects'
import type { User } from '@supabase/supabase-js'

export interface AdminAuthContext {
  user: User
  supabase: Awaited<ReturnType<typeof createClient>>
  adminRecord: { user_id: string }
}

export interface VerifyAdminResult {
  isAdmin: boolean
  user: User | null
  supabase: Awaited<ReturnType<typeof createClient>>
  error: string | null
}

export type AuthenticatedRoleResult =
  | {
      status: 'unauthenticated'
      user: null
      supabase: Awaited<ReturnType<typeof createClient>>
      error: string | null
    }
  | {
      status: 'admin'
      user: User
      supabase: Awaited<ReturnType<typeof createClient>>
    }
  | {
      status: 'student'
      user: User
      supabase: Awaited<ReturnType<typeof createClient>>
    }
  | {
      status: 'error'
      user: User
      supabase: Awaited<ReturnType<typeof createClient>>
      error: string
    }

/**
 * Checks whether an authenticated user is listed in `public.admin_users`.
 * Explicitly distinguishes a verified non-admin ("student") from a database/network failure ("error").
 */
export async function resolveUserAdminMembership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: User
): Promise<
  | { status: 'admin'; adminRecord: { user_id: string } }
  | { status: 'student' }
  | { status: 'error'; error: string }
> {
  const { data: adminRecord, error: adminQueryError } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (adminQueryError) {
    return { status: 'error', error: adminQueryError.message }
  }

  if (!adminRecord) {
    return { status: 'student' }
  }

  return { status: 'admin', adminRecord }
}

/**
 * Server-side role resolver for post-authentication routing.
 * Fails closed on errors without misclassifying an admin as a student.
 */
export const resolveAuthenticatedUserRole = cache(
  async (): Promise<AuthenticatedRoleResult> => {
    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return {
        status: 'unauthenticated',
        user: null,
        supabase,
        error: authError?.message || null,
      }
    }

    const membership = await resolveUserAdminMembership(supabase, user)

    if (membership.status === 'error') {
      return {
        status: 'error',
        user,
        supabase,
        error: membership.error,
      }
    }

    if (membership.status === 'admin') {
      return {
        status: 'admin',
        user,
        supabase,
      }
    }

    return {
      status: 'student',
      user,
      supabase,
    }
  }
)

/**
 * Redirects an already-authenticated user away from `/login` or `/register`
 * to `/admin` (if verified in `public.admin_users`) or `/dashboard` (or safe intended path).
 * Unauthenticated users and failed role-check queries remain on the auth page.
 */
export async function redirectIfAuthenticated(params: {
  lesson?: string | null
  next?: string | null
  returnUrl?: string | null
}): Promise<void> {
  const roleResult = await resolveAuthenticatedUserRole()
  if (roleResult.status !== 'admin' && roleResult.status !== 'student') {
    return
  }

  const requestedDestination = resolvePostAuthRedirect(params)
  redirect(
    resolveRoleAwarePostAuthRedirect(roleResult.status, requestedDestination)
  )
}

/**
 * Server-side authorization guard enforcing admin privileges.
 *
 * Security Requirements:
 * 1. Calls supabase.auth.getUser() on the server to verify the authenticated user.
 * 2. Redirects unauthenticated visitors to `/login`.
 * 3. Queries `public.admin_users` for a row matching the authenticated user's ID.
 * 4. Denies access if the user is not an admin or if the authorization query fails.
 * 5. Redirects authenticated non-admin users to `/dashboard`.
 * 6. Never trusts client-side metadata, roles, or email matching.
 *
 * Wrapped with React cache() to deduplicate requests within the same render pass.
 */
export const requireAdmin = cache(async (): Promise<AdminAuthContext> => {
  const supabase = await createClient()

  // 1. Authenticate user from server session
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('/login')
  }

  // 2. Query public.admin_users for verified membership
  const membership = await resolveUserAdminMembership(supabase, user)

  // 3. Deny access if query fails or no matching row found
  if (membership.status !== 'admin') {
    console.warn(
      `[requireAdmin] Access denied for user ${user.id}:`,
      membership.status === 'error'
        ? membership.error
        : 'User is not listed in public.admin_users'
    )
    redirect('/dashboard')
  }

  return {
    user,
    supabase,
    adminRecord: membership.adminRecord,
  }
})

/**
 * Non-redirecting server-side admin verifier for Server Actions and API endpoints.
 */
export const verifyAdmin = cache(async (): Promise<VerifyAdminResult> => {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return {
      isAdmin: false,
      user: null,
      supabase,
      error: authError?.message || 'User is not authenticated',
    }
  }

  const membership = await resolveUserAdminMembership(supabase, user)

  if (membership.status !== 'admin') {
    return {
      isAdmin: false,
      user,
      supabase,
      error:
        membership.status === 'error'
          ? membership.error
          : 'User is not authorized as an admin',
    }
  }

  return {
    isAdmin: true,
    user,
    supabase,
    error: null,
  }
})
