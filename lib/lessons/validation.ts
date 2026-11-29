const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const LESSON_TITLE_MIN_LENGTH = 2
export const LESSON_TITLE_MAX_LENGTH = 200

export function isValidUuid(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim())
}

export function validateLessonTitle(
  rawTitle: string | null | undefined
): { valid: true; value: string } | { valid: false; error: string } {
  const title = rawTitle?.trim() ?? ''
  if (title.length < LESSON_TITLE_MIN_LENGTH) {
    return {
      valid: false,
      error: 'عنوان الدرس يجب أن يتكون من حرفين على الأقل',
    }
  }
  if (title.length > LESSON_TITLE_MAX_LENGTH) {
    return {
      valid: false,
      error: `عنوان الدرس يجب ألا يتجاوز ${LESSON_TITLE_MAX_LENGTH} حرفاً`,
    }
  }
  return { valid: true, value: title }
}

export function validateLessonNumber(
  rawNumber: unknown
): { valid: true; value: number } | { valid: false; error: string } {
  const num = typeof rawNumber === 'number' ? rawNumber : Number(rawNumber)
  if (!Number.isFinite(num) || !Number.isInteger(num) || num < 1) {
    return {
      valid: false,
      error: 'رقم الدرس يجب أن يكون رقماً صحيحاً موجباً (1 فأكثر)',
    }
  }
  return { valid: true, value: num }
}

export function normalizeLessonDescription(
  rawDescription: string | null | undefined
): string | null {
  const trimmed = rawDescription?.trim() ?? ''
  return trimmed.length > 0 ? trimmed : null
}

/**
 * Builds the student-facing Lesson Kit preview URL when track, unit position,
 * and lesson number are valid.
 */
export function getLessonKitHref(
  track: string | null | undefined,
  unitPosition: number | null | undefined,
  lessonNumber: number | null | undefined
): string | null {
  const normalizedTrack = track?.trim().toLowerCase()
  if (normalizedTrack !== 'general' && normalizedTrack !== 'languages') {
    return null
  }
  if (
    typeof unitPosition !== 'number' ||
    !Number.isInteger(unitPosition) ||
    unitPosition < 1
  ) {
    return null
  }
  if (
    typeof lessonNumber !== 'number' ||
    !Number.isInteger(lessonNumber) ||
    lessonNumber < 1
  ) {
    return null
  }
  return `/resources/${normalizedTrack}/${unitPosition}/${lessonNumber}`
}
