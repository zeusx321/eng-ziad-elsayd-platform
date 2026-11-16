'use server'

import { revalidatePath } from 'next/cache'
import { verifyAdmin } from '@/lib/auth/require-admin'
import { ActionResponse } from './admin-courses'

export async function createLessonAction(formData: {
  plan_id: string
  title: string
  description?: string
  lesson_number: number
  video_url: string
  is_published?: boolean
}): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!formData.plan_id) {
    return { success: false, error: 'يجب اختيار الخطة الدراسية التابع لها الدرس' }
  }

  const title = formData.title?.trim()
  if (!title || title.length < 2) {
    return { success: false, error: 'عنوان الدرس يجب أن يتكون من حرفين على الأقل' }
  }

  const lessonNumber = Number(formData.lesson_number) || 1

  const insertPayload = {
    plan_id: formData.plan_id,
    title,
    description: formData.description?.trim() || null,
    lesson_number: lessonNumber,
    video_url: formData.video_url?.trim() || '',
    is_published: Boolean(formData.is_published),
    created_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('lessons')
    .insert(insertPayload)
    .select()
    .single()

  if (error) {
    console.error('[createLessonAction] Error:', error.message)
    return { success: false, error: `فشل إنشاء الدرس: ${error.message}` }
  }

  // Sync lesson_count in course_plans if column exists
  try {
    const { count } = await supabase
      .from('lessons')
      .select('*', { count: 'exact', head: true })
      .eq('plan_id', formData.plan_id)

    if (typeof count === 'number') {
      await supabase
        .from('course_plans')
        .update({ lesson_count: count })
        .eq('id', formData.plan_id)
    }
  } catch {
    // Non-blocking sync
  }

  revalidatePath('/admin')
  revalidatePath('/admin/lessons')
  revalidatePath('/admin/plans')
  revalidatePath('/admin/courses')

  return { success: true, data }
}

export async function updateLessonAction(
  id: string,
  formData: {
    title: string
    description?: string
    lesson_number: number
    video_url: string
    is_published?: boolean
  }
): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!id) {
    return { success: false, error: 'معرّف الدرس غير محدد' }
  }

  const title = formData.title?.trim()
  if (!title || title.length < 2) {
    return { success: false, error: 'عنوان الدرس يجب أن يتكون من حرفين على الأقل' }
  }

  const { data, error } = await supabase
    .from('lessons')
    .update({
      title,
      description: formData.description?.trim() || null,
      lesson_number: Number(formData.lesson_number) || 1,
      video_url: formData.video_url?.trim() || '',
      is_published: Boolean(formData.is_published),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('[updateLessonAction] Error:', error.message)
    return { success: false, error: `فشل تعديل الدرس: ${error.message}` }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/lessons')

  return { success: true, data }
}

export async function toggleLessonPublishAction(
  id: string,
  currentStatus: boolean
): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  const { data, error } = await supabase
    .from('lessons')
    .update({ is_published: !currentStatus })
    .eq('id', id)
    .select('id, is_published')
    .single()

  if (error) {
    return { success: false, error: error.message }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/lessons')

  return { success: true, data }
}

export async function deleteLessonAction(id: string): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!id) {
    return { success: false, error: 'معرّف الدرس غير محدد' }
  }

  // Fetch plan_id before deletion to sync count
  const { data: lessonToDelete } = await supabase
    .from('lessons')
    .select('plan_id')
    .eq('id', id)
    .single()

  const { error } = await supabase.from('lessons').delete().eq('id', id)

  if (error) {
    console.error('[deleteLessonAction] Error:', error.message)
    return { success: false, error: `تعذر حذف الدرس: ${error.message}` }
  }

  // Sync lesson_count in course_plans if column exists
  if (lessonToDelete?.plan_id) {
    try {
      const { count } = await supabase
        .from('lessons')
        .select('*', { count: 'exact', head: true })
        .eq('plan_id', lessonToDelete.plan_id)

      await supabase
        .from('course_plans')
        .update({ lesson_count: count || 0 })
        .eq('id', lessonToDelete.plan_id)
    } catch {
      // Non-blocking sync
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/lessons')
  revalidatePath('/admin/plans')
  revalidatePath('/admin/courses')

  return { success: true }
}
