'use server'

import { revalidatePath } from 'next/cache'
import { verifyAdmin } from '@/lib/auth/require-admin'
import { ActionResponse } from './admin-courses'
import { AdminCourseSection, AdminLessonItem } from '@/types'
import {
  getLessonKitHref,
  isValidUuid,
  normalizeLessonDescription,
  validateLessonNumber,
  validateLessonTitle,
} from '@/lib/lessons/validation'

export interface CreateLessonInput {
  course_id: string
  section_id: string
  title: string
  description?: string | null
  lesson_number: number
  is_published?: boolean
}

export interface UpdateLessonInput {
  course_id: string
  section_id: string
  title: string
  description?: string | null
  lesson_number: number
  is_published: boolean
}

interface VerifiedCourseAndSection {
  course: { id: string; slug: string; track: string }
  section: { id: string; course_id: string; position: number }
}

const LESSON_PUBLIC_SELECT =
  'id, course_id, section_id, title, description, lesson_number, is_published, created_at'

async function verifyCourseAndSectionOwnership(
  supabase: NonNullable<Awaited<ReturnType<typeof verifyAdmin>>['supabase']>,
  courseId: string,
  sectionId: string
): Promise<
  | { ok: true; data: VerifiedCourseAndSection }
  | { ok: false; error: string }
> {
  const [courseRes, sectionRes] = await Promise.all([
    supabase
      .from('courses')
      .select('id, slug, track')
      .eq('id', courseId)
      .maybeSingle(),
    supabase
      .from('course_sections')
      .select('id, course_id, position')
      .eq('id', sectionId)
      .maybeSingle(),
  ])

  if (courseRes.error) {
    return {
      ok: false,
      error: `تعذر التحقق من بيانات الكورس: ${courseRes.error.message}`,
    }
  }
  if (!courseRes.data) {
    return { ok: false, error: 'الكورس المختار غير موجود' }
  }

  if (sectionRes.error) {
    return {
      ok: false,
      error: `تعذر التحقق من بيانات الوحدة: ${sectionRes.error.message}`,
    }
  }
  if (!sectionRes.data) {
    return { ok: false, error: 'الوحدة المختارة غير موجودة' }
  }

  if (sectionRes.data.course_id !== courseRes.data.id) {
    return {
      ok: false,
      error: 'الوحدة المختارة لا تنتمي إلى الكورس المحدد',
    }
  }

  return {
    ok: true,
    data: {
      course: courseRes.data,
      section: sectionRes.data,
    },
  }
}

function revalidateLessonRoutes(params: {
  courseSlug?: string | null
  track?: string | null
  unitPosition?: number | null
  lessonNumber?: number | null
  previousUnitPosition?: number | null
  previousLessonNumber?: number | null
}) {
  revalidatePath('/admin')
  revalidatePath('/admin/lessons')

  if (params.courseSlug) {
    revalidatePath(`/courses/${params.courseSlug}`)
  }

  const kitPath = getLessonKitHref(
    params.track,
    params.unitPosition,
    params.lessonNumber
  )
  if (kitPath) {
    revalidatePath(kitPath)
  }

  const prevKitPath = getLessonKitHref(
    params.track,
    params.previousUnitPosition,
    params.previousLessonNumber
  )
  if (prevKitPath && prevKitPath !== kitPath) {
    revalidatePath(prevKitPath)
  }
}

/**
 * Fetches ordered units (course_sections) with lesson counts for a specific course.
 * Used when switching courses inside the Create Lesson modal.
 */
export async function getCourseSectionsForAdminAction(
  courseId: string
): Promise<ActionResponse<AdminCourseSection[]>> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return {
      success: false,
      error: authError || 'غير مصرح لك بإجراء هذه العملية',
    }
  }

  if (!isValidUuid(courseId)) {
    return { success: false, error: 'معرّف الكورس غير صالح' }
  }

  const [sectionsRes, lessonRefsRes] = await Promise.all([
    supabase
      .from('course_sections')
      .select('id, course_id, title, description, position, is_free')
      .eq('course_id', courseId)
      .order('position', { ascending: true }),
    supabase
      .from('lessons')
      .select('section_id')
      .eq('course_id', courseId),
  ])

  if (sectionsRes.error) {
    return {
      success: false,
      error: `تعذر جلب وحدات الكورس: ${sectionsRes.error.message}`,
    }
  }

  const countsBySection = new Map<string, number>()
  for (const row of lessonRefsRes.data || []) {
    if (row.section_id) {
      countsBySection.set(
        row.section_id,
        (countsBySection.get(row.section_id) || 0) + 1
      )
    }
  }

  const sections: AdminCourseSection[] = (sectionsRes.data || []).map((s) => ({
    id: s.id,
    course_id: s.course_id,
    title: s.title,
    description: s.description ?? null,
    position: s.position,
    is_free: Boolean(s.is_free),
    lessons_count: countsBySection.get(s.id) || 0,
  }))

  return { success: true, data: sections }
}

export async function createLessonAction(
  formData: CreateLessonInput
): Promise<ActionResponse<AdminLessonItem>> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return {
      success: false,
      error: authError || 'غير مصرح لك بإجراء هذه العملية',
    }
  }

  if (!isValidUuid(formData.course_id)) {
    return { success: false, error: 'يجب اختيار كورس صحيح للدرس' }
  }

  if (!isValidUuid(formData.section_id)) {
    return { success: false, error: 'يجب اختيار وحدة صحيحة للدرس' }
  }

  const titleCheck = validateLessonTitle(formData.title)
  if (!titleCheck.valid) {
    return { success: false, error: titleCheck.error }
  }

  const numberCheck = validateLessonNumber(formData.lesson_number)
  if (!numberCheck.valid) {
    return { success: false, error: numberCheck.error }
  }

  const ownership = await verifyCourseAndSectionOwnership(
    supabase,
    formData.course_id,
    formData.section_id
  )
  if (!ownership.ok) {
    return { success: false, error: ownership.error }
  }

  // Pre-check uniqueness of (section_id, lesson_number) for clear validation feedback
  const { data: existingDuplicate, error: dupCheckError } = await supabase
    .from('lessons')
    .select('id')
    .eq('section_id', ownership.data.section.id)
    .eq('lesson_number', numberCheck.value)
    .maybeSingle()

  if (dupCheckError) {
    return {
      success: false,
      error: `تعذر التحقق من ترتيب الدرس: ${dupCheckError.message}`,
    }
  }

  if (existingDuplicate) {
    return {
      success: false,
      error: `يوجد درس آخر برقم (${numberCheck.value}) داخل هذه الوحدة بالفعل. يرجى اختيار رقم مختلف.`,
    }
  }

  const insertPayload = {
    course_id: ownership.data.course.id,
    section_id: ownership.data.section.id,
    title: titleCheck.value,
    description: normalizeLessonDescription(formData.description),
    lesson_number: numberCheck.value,
    is_published: Boolean(formData.is_published),
  }

  const { data, error } = await supabase
    .from('lessons')
    .insert(insertPayload)
    .select(LESSON_PUBLIC_SELECT)
    .single()

  if (error) {
    if (error.code === '23505') {
      return {
        success: false,
        error: `يوجد درس آخر برقم (${numberCheck.value}) داخل هذه الوحدة بالفعل. يرجى اختيار رقم مختلف.`,
      }
    }
    if (error.code === '23503') {
      return {
        success: false,
        error: 'العلاقة بين الكورس والوحدة غير صالحة.',
      }
    }
    console.error('[createLessonAction] Error:', error.message)
    return { success: false, error: `فشل إنشاء الدرس: ${error.message}` }
  }

  revalidateLessonRoutes({
    courseSlug: ownership.data.course.slug,
    track: ownership.data.course.track,
    unitPosition: ownership.data.section.position,
    lessonNumber: data.lesson_number,
  })

  return { success: true, data: data as AdminLessonItem }
}

export async function updateLessonAction(
  id: string,
  formData: UpdateLessonInput
): Promise<ActionResponse<AdminLessonItem>> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return {
      success: false,
      error: authError || 'غير مصرح لك بإجراء هذه العملية',
    }
  }

  if (!isValidUuid(id)) {
    return { success: false, error: 'معرّف الدرس غير صالح' }
  }

  if (!isValidUuid(formData.course_id)) {
    return { success: false, error: 'معرّف الكورس غير صالح' }
  }

  if (!isValidUuid(formData.section_id)) {
    return { success: false, error: 'يجب اختيار وحدة صحيحة للدرس' }
  }

  const titleCheck = validateLessonTitle(formData.title)
  if (!titleCheck.valid) {
    return { success: false, error: titleCheck.error }
  }

  const numberCheck = validateLessonNumber(formData.lesson_number)
  if (!numberCheck.valid) {
    return { success: false, error: numberCheck.error }
  }

  // Load existing lesson to verify existence and prevent cross-course moves
  const { data: existingLesson, error: fetchError } = await supabase
    .from('lessons')
    .select('id, course_id, section_id, lesson_number')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    return {
      success: false,
      error: `تعذر جلب بيانات الدرس الحالي: ${fetchError.message}`,
    }
  }

  if (!existingLesson) {
    return { success: false, error: 'الدرس المطلوب تعديله غير موجود' }
  }

  if (existingLesson.course_id !== formData.course_id) {
    return {
      success: false,
      error: 'لا يمكن تغيير الكورس التابع له الدرس؛ يمكن تغيير الوحدة فقط ضمن نفس الكورس.',
    }
  }

  const ownership = await verifyCourseAndSectionOwnership(
    supabase,
    existingLesson.course_id,
    formData.section_id
  )
  if (!ownership.ok) {
    return { success: false, error: ownership.error }
  }

  // Check if another lesson in the target section already uses this lesson_number
  const { data: duplicateLesson, error: dupCheckError } = await supabase
    .from('lessons')
    .select('id')
    .eq('section_id', ownership.data.section.id)
    .eq('lesson_number', numberCheck.value)
    .neq('id', id)
    .maybeSingle()

  if (dupCheckError) {
    return {
      success: false,
      error: `تعذر التحقق من ترتيب الدرس: ${dupCheckError.message}`,
    }
  }

  if (duplicateLesson) {
    return {
      success: false,
      error: `يوجد درس آخر برقم (${numberCheck.value}) داخل هذه الوحدة بالفعل. يرجى اختيار رقم مختلف.`,
    }
  }

  // Fetch previous section position if section changed so old Lesson Kit path is also revalidated
  let previousSectionPosition: number | null = ownership.data.section.position
  if (existingLesson.section_id !== ownership.data.section.id) {
    const { data: oldSection } = await supabase
      .from('course_sections')
      .select('position')
      .eq('id', existingLesson.section_id)
      .maybeSingle()
    previousSectionPosition = oldSection?.position ?? null
  }

  const updatePayload = {
    section_id: ownership.data.section.id,
    title: titleCheck.value,
    description: normalizeLessonDescription(formData.description),
    lesson_number: numberCheck.value,
    is_published: Boolean(formData.is_published),
  }

  const { data, error } = await supabase
    .from('lessons')
    .update(updatePayload)
    .eq('id', id)
    .eq('course_id', existingLesson.course_id)
    .select(LESSON_PUBLIC_SELECT)
    .single()

  if (error) {
    if (error.code === '23505') {
      return {
        success: false,
        error: `يوجد درس آخر برقم (${numberCheck.value}) داخل هذه الوحدة بالفعل. يرجى اختيار رقم مختلف.`,
      }
    }
    if (error.code === '23503') {
      return {
        success: false,
        error: 'الوحدة المختارة غير متوافقة مع الكورس.',
      }
    }
    console.error('[updateLessonAction] Error:', error.message)
    return { success: false, error: `فشل تعديل الدرس: ${error.message}` }
  }

  revalidateLessonRoutes({
    courseSlug: ownership.data.course.slug,
    track: ownership.data.course.track,
    unitPosition: ownership.data.section.position,
    lessonNumber: data.lesson_number,
    previousUnitPosition: previousSectionPosition,
    previousLessonNumber: existingLesson.lesson_number,
  })

  return { success: true, data: data as AdminLessonItem }
}

export async function toggleLessonPublishAction(
  id: string,
  currentStatus?: boolean
): Promise<ActionResponse<{ id: string; is_published: boolean }>> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return {
      success: false,
      error: authError || 'غير مصرح لك بإجراء هذه العملية',
    }
  }

  if (!isValidUuid(id)) {
    return { success: false, error: 'معرّف الدرس غير صالح' }
  }

  const { data: existingLesson, error: fetchError } = await supabase
    .from('lessons')
    .select('id, course_id, section_id, lesson_number, is_published')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    return {
      success: false,
      error: `تعذر جلب حالة الدرس: ${fetchError.message}`,
    }
  }

  if (!existingLesson) {
    return { success: false, error: 'الدرس غير موجود' }
  }

  const nextPublished =
    typeof currentStatus === 'boolean'
      ? !currentStatus
      : !Boolean(existingLesson.is_published)

  const { data, error } = await supabase
    .from('lessons')
    .update({ is_published: nextPublished })
    .eq('id', id)
    .select('id, is_published')
    .single()

  if (error) {
    return { success: false, error: `فشل تحديث حالة النشر: ${error.message}` }
  }

  const [courseRes, sectionRes] = await Promise.all([
    supabase
      .from('courses')
      .select('slug, track')
      .eq('id', existingLesson.course_id)
      .maybeSingle(),
    supabase
      .from('course_sections')
      .select('position')
      .eq('id', existingLesson.section_id)
      .maybeSingle(),
  ])

  revalidateLessonRoutes({
    courseSlug: courseRes.data?.slug,
    track: courseRes.data?.track,
    unitPosition: sectionRes.data?.position,
    lessonNumber: existingLesson.lesson_number,
  })

  return {
    success: true,
    data: { id: data.id, is_published: Boolean(data.is_published) },
  }
}

export async function deleteLessonAction(id: string): Promise<ActionResponse> {
  const { isAdmin, supabase, error: authError } = await verifyAdmin()
  if (!isAdmin || !supabase) {
    return {
      success: false,
      error: authError || 'غير مصرح لك بإجراء هذه العملية',
    }
  }

  if (!isValidUuid(id)) {
    return { success: false, error: 'معرّف الدرس غير صالح' }
  }

  const { data: lessonToDelete, error: fetchError } = await supabase
    .from('lessons')
    .select('id, course_id, section_id, lesson_number')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    return {
      success: false,
      error: `تعذر التحقق من بيانات الدرس: ${fetchError.message}`,
    }
  }

  if (!lessonToDelete) {
    return { success: false, error: 'الدرس غير موجود أو تم حذفه بالفعل' }
  }

  const [courseRes, sectionRes] = await Promise.all([
    supabase
      .from('courses')
      .select('slug, track')
      .eq('id', lessonToDelete.course_id)
      .maybeSingle(),
    supabase
      .from('course_sections')
      .select('position')
      .eq('id', lessonToDelete.section_id)
      .maybeSingle(),
  ])

  const { error } = await supabase.from('lessons').delete().eq('id', id)

  if (error) {
    if (error.code === '23503') {
      return {
        success: false,
        error:
          'لا يمكن حذف هذا الدرس لوجود بيانات مرتبطة به (مثل المرفقات أو الاختبارات أو سجل تقدم الطلاب).',
      }
    }
    console.error('[deleteLessonAction] Error:', error.message)
    return { success: false, error: `تعذر حذف الدرس: ${error.message}` }
  }

  revalidateLessonRoutes({
    courseSlug: courseRes.data?.slug,
    track: courseRes.data?.track,
    unitPosition: sectionRes.data?.position,
    lessonNumber: lessonToDelete.lesson_number,
  })

  return { success: true }
}
