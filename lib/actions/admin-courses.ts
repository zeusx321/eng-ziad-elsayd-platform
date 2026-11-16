'use server'

import { revalidatePath } from 'next/cache'
import { verifyAdmin } from '@/lib/auth/require-admin'

export interface ActionResponse<T = any> {
  success: boolean
  data?: T
  error?: string
}

function generateSlug(title: string): string {
  const clean = title
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\u0600-\u06FF-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '')

  return clean ? `${clean}-${Date.now().toString().slice(-4)}` : `course-${Date.now()}`
}

export async function createCourseAction(formData: {
  title: string
  slug?: string
  description?: string
  subject?: string
  grade: string
  track: string
  price: number
  thumbnail_url?: string | null
  is_published?: boolean
}): Promise<ActionResponse> {
  // 1. Enforce Server-Side Admin Authorization
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  // 2. Server-side validation
  const title = formData.title?.trim()
  if (!title || title.length < 3) {
    return { success: false, error: 'عنوان الكورس يجب أن يتكون من 3 أحرف على الأقل' }
  }

  const price = Number(formData.price)
  if (isNaN(price) || price < 0) {
    return { success: false, error: 'سعر الكورس يجب أن يكون رقماً صحيحاً موجباً' }
  }

  const validGrades = ['grade_1', 'grade_2', 'grade_3']
  if (!validGrades.includes(formData.grade)) {
    return { success: false, error: 'المرحلة الدراسية المحددة غير صحيحة' }
  }

  const validTracks = ['general', 'languages']
  if (!validTracks.includes(formData.track)) {
    return { success: false, error: 'المسار الدراسي المحدد غير صحيح' }
  }

  const slug = formData.slug?.trim() ? formData.slug.trim() : generateSlug(title)

  // 3. Insert into Supabase
  const insertPayload = {
    title,
    slug,
    description: formData.description?.trim() || null,
    subject: formData.subject?.trim() || 'programming',
    grade: formData.grade,
    track: formData.track,
    price,
    thumbnail_url: formData.thumbnail_url?.trim() || null,
    is_published: Boolean(formData.is_published),
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('courses')
    .insert(insertPayload)
    .select()
    .single()

  if (error) {
    console.error('[createCourseAction] Database Error:', error.message)
    return { success: false, error: `فشل إنشاء الكورس: ${error.message}` }
  }

  // 4. Revalidate cache
  revalidatePath('/admin')
  revalidatePath('/admin/courses')
  revalidatePath('/courses')

  return { success: true, data }
}

export async function updateCourseAction(
  id: string,
  formData: {
    title: string
    slug?: string
    description?: string
    subject?: string
    grade: string
    track: string
    price: number
    thumbnail_url?: string | null
    is_published?: boolean
  }
): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!id) {
    return { success: false, error: 'معرّف الكورس غير محدد' }
  }

  const title = formData.title?.trim()
  if (!title || title.length < 3) {
    return { success: false, error: 'عنوان الكورس يجب أن يتكون من 3 أحرف على الأقل' }
  }

  const price = Number(formData.price)
  if (isNaN(price) || price < 0) {
    return { success: false, error: 'سعر الكورس يجب أن يكون رقماً صحيحاً موجباً' }
  }

  const updatePayload = {
    title,
    ...(formData.slug ? { slug: formData.slug.trim() } : {}),
    description: formData.description?.trim() || null,
    subject: formData.subject?.trim() || 'programming',
    grade: formData.grade,
    track: formData.track,
    price,
    thumbnail_url: formData.thumbnail_url?.trim() || null,
    is_published: Boolean(formData.is_published),
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('courses')
    .update(updatePayload)
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('[updateCourseAction] Database Error:', error.message)
    return { success: false, error: `فشل تعديل الكورس: ${error.message}` }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/courses')
  revalidatePath(`/admin/courses/${id}`)
  revalidatePath('/courses')

  return { success: true, data }
}

export async function toggleCoursePublishAction(
  id: string,
  currentStatus: boolean
): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  const { data, error } = await supabase
    .from('courses')
    .update({ is_published: !currentStatus, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('id, is_published')
    .single()

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/courses')
  revalidatePath('/courses')

  return { success: true, data }
}

export async function deleteCourseAction(id: string): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!id) {
    return { success: false, error: 'معرّف الكورس غير محدد' }
  }

  // Delete course
  const { error } = await supabase.from('courses').delete().eq('id', id)

  if (error) {
    console.error('[deleteCourseAction] Database Error:', error.message)
    return {
      success: false,
      error: `تعذر حذف الكورس: ${error.message} (قد يكون مرتبطاً بخطط أو دروس)`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/courses')
  revalidatePath('/courses')

  return { success: true }
}
