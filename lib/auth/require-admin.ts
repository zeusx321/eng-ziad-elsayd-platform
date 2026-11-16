import { cache } from 'react'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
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
  const { data: adminRecord, error: adminQueryError } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  // 3. Deny access if query fails or no matching row found
  if (adminQueryError || !adminRecord) {
    console.warn(
      `[requireAdmin] Access denied for user ${user.id}:`,
      adminQueryError?.message || 'User is not listed in public.admin_users'
    )
    redirect('/dashboard')
  }

  return {
    user,
    supabase,
    adminRecord,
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

  const { data: adminRecord, error: adminQueryError } = await supabase
    .from('admin_users')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (adminQueryError || !adminRecord) {
    return {
      isAdmin: false,
      user,
      supabase,
      error: adminQueryError?.message || 'User is not authorized as an admin',
    }
  }

  return {
    isAdmin: true,
    user,
    supabase,
    error: null,
  }
})
