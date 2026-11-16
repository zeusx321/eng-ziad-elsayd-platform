'use server'

import { revalidatePath } from 'next/cache'
import { verifyAdmin } from '@/lib/auth/require-admin'
import { ActionResponse } from './admin-courses'

function parseTermToNumber(term: string | number | undefined | null): number {
  if (typeof term === 'number') {
    return term === 2 ? 2 : 1
  }
  if (!term) return 1
  const clean = String(term).trim().toLowerCase()
  if (clean === 'term_2' || clean === '2' || clean === 'term2') {
    return 2
  }
  return 1
}

export async function createPlanAction(formData: {
  course_id: string
  price: number
  billing_period: string
  term: string | number
  lesson_count?: number
}): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!formData.course_id) {
    return { success: false, error: 'يجب اختيار الكورس المرتبط بالخطة' }
  }

  const price = Number(formData.price)
  if (isNaN(price) || price < 0) {
    return { success: false, error: 'سعر الخطة يجب أن يكون رقماً صحيحاً وموجباً' }
  }

  const lessonCount =
    typeof formData.lesson_count === 'number' && formData.lesson_count > 0
      ? formData.lesson_count
      : 1

  const insertPayload = {
    course_id: formData.course_id,
    price,
    billing_period: formData.billing_period || 'monthly',
    term: parseTermToNumber(formData.term),
    lesson_count: lessonCount,
    created_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from('course_plans')
    .insert(insertPayload)
    .select()
    .single()

  if (error) {
    console.error('[createPlanAction] Error:', error.message)
    return { success: false, error: `فشل إنشاء الخطة: ${error.message}` }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/plans')
  revalidatePath('/admin/courses')
  revalidatePath(`/admin/courses/${formData.course_id}`)

  return { success: true, data }
}

export async function updatePlanAction(
  id: string,
  formData: {
    price: number
    billing_period: string
    term: string | number
  }
): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!id) {
    return { success: false, error: 'معرّف الخطة غير محدد' }
  }

  const price = Number(formData.price)
  if (isNaN(price) || price < 0) {
    return { success: false, error: 'سعر الخطة يجب أن يكون رقماً صحيحاً وموجباً' }
  }

  const { data, error } = await supabase
    .from('course_plans')
    .update({
      price,
      billing_period: formData.billing_period,
      term: parseTermToNumber(formData.term),
    })
    .eq('id', id)
    .select()
    .single()

  if (error) {
    console.error('[updatePlanAction] Error:', error.message)
    return { success: false, error: `فشل تعديل الخطة: ${error.message}` }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/plans')
  revalidatePath('/admin/courses')

  return { success: true, data }
}

export async function deletePlanAction(id: string): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return { success: false, error: authError || 'غير مصرح لك بإجراء هذه العملية' }
  }

  if (!id) {
    return { success: false, error: 'معرّف الخطة غير محدد' }
  }

  const { error } = await supabase.from('course_plans').delete().eq('id', id)

  if (error) {
    console.error('[deletePlanAction] Error:', error.message)
    return {
      success: false,
      error: `تعذر حذف الخطة: ${error.message} (قد تكون مرتبطة بدروس أو اشتراكات)`,
    }
  }

  revalidatePath('/admin')
  revalidatePath('/admin/plans')
  revalidatePath('/admin/courses')

  return { success: true }
}
