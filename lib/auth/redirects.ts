import { isValidUuid } from "@/lib/lessons/validation";

export type LessonTrack = "general" | "languages";

export interface ParsedLessonPath {
  track: LessonTrack;
  unitNumber: number;
  lessonNumber: number;
  path: string;
}

const LESSON_PATH_REGEX = /^\/resources\/(general|languages)\/([1-9]\d*)\/([1-9]\d*)$/;

const AUTH_ROUTE_PREFIXES = ["/login", "/register", "/auth"];

/**
 * Returns true if the pathname belongs to an authentication route, preventing redirect loops.
 */
export function isAuthRoutePath(pathname: string): boolean {
  const normalized = pathname.trim().toLowerCase();
  return AUTH_ROUTE_PREFIXES.some(
    (prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`)
  );
}

/**
 * Validates and normalizes an internal relative URL path to prevent open redirects.
 * Rejects external URLs, protocol-relative URLs (//), backslashes, and control characters.
 */
export function sanitizeInternalPath(
  raw: string | null | undefined
): string | null {
  if (!raw || typeof raw !== "string") return null;
  if (/[\u0000-\u001F\u007F]/.test(raw)) {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return null;
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return null;
  }
  if (trimmed.includes("\\")) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, "https://codexa.local");
    if (parsed.origin !== "https://codexa.local") {
      return null;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/**
 * Sanitizes an internal redirect target and blocks auth routes so login/register never loop.
 */
export function sanitizePostAuthPath(
  raw: string | null | undefined
): string | null {
  const safePath = sanitizeInternalPath(raw);
  if (!safePath) return null;

  try {
    const parsed = new URL(safePath, "https://codexa.local");
    if (isAuthRoutePath(parsed.pathname)) {
      return null;
    }
    return safePath;
  } catch {
    return null;
  }
}

/**
 * Validates a Lesson Kit path (/resources/{track}/{unitNumber}/{lessonNumber}).
 */
export function parseLessonPath(
  raw: string | null | undefined
): ParsedLessonPath | null {
  const safePath = sanitizeInternalPath(raw);
  if (!safePath) return null;

  try {
    const parsed = new URL(safePath, "https://codexa.local");
    const match = LESSON_PATH_REGEX.exec(parsed.pathname);
    if (!match) return null;

    const track = match[1] as LessonTrack;
    const unitNumber = Number.parseInt(match[2], 10);
    const lessonNumber = Number.parseInt(match[3], 10);

    if (
      !Number.isSafeInteger(unitNumber) ||
      !Number.isSafeInteger(lessonNumber) ||
      unitNumber < 1 ||
      lessonNumber < 1
    ) {
      return null;
    }

    return {
      track,
      unitNumber,
      lessonNumber,
      path: `/resources/${track}/${unitNumber}/${lessonNumber}`,
    };
  } catch {
    return null;
  }
}

/**
 * Builds the Unit Learning Dashboard URL using stable course, section, and optional lesson IDs.
 */
export function buildUnitDashboardHref(params: {
  courseId: string;
  sectionId: string;
  lessonId?: string | null;
}): string | null {
  if (!isValidUuid(params.courseId) || !isValidUuid(params.sectionId)) {
    return null;
  }

  const basePath = `/learn/${params.courseId.trim()}/unit/${params.sectionId.trim()}`;
  if (params.lessonId && isValidUuid(params.lessonId)) {
    return `${basePath}?lesson=${encodeURIComponent(params.lessonId.trim())}`;
  }

  return basePath;
}

/** Builds the short-lived post-auth intent used to finish an explicit free-unit start. */
export function buildFreeEnrollmentIntentHref(params: {
  courseId: string;
  sectionId: string;
  lessonId?: string | null;
}): string | null {
  if (!isValidUuid(params.courseId) || !isValidUuid(params.sectionId)) {
    return null;
  }

  const query = new URLSearchParams({
    courseId: params.courseId.trim(),
    sectionId: params.sectionId.trim(),
  });
  if (params.lessonId && isValidUuid(params.lessonId)) {
    query.set("lesson", params.lessonId.trim());
  }
  return `/enroll/free?${query.toString()}`;
}

/**
 * Builds the Student Dashboard URL, preserving a validated intended lesson if provided.
 */
export function buildDashboardHref(lessonPath?: string | null): string {
  const parsed = parseLessonPath(lessonPath);
  if (!parsed) return "/dashboard";
  return `/dashboard?lesson=${encodeURIComponent(parsed.path)}`;
}

/**
 * Extracts a validated lesson path from either `lesson`, `next`, or `returnUrl` parameters.
 */
export function extractIntendedLessonPath(params: {
  lesson?: string | null;
  next?: string | null;
  returnUrl?: string | null;
}): string | null {
  const directLesson = parseLessonPath(params.lesson);
  if (directLesson) return directLesson.path;

  for (const candidate of [params.next, params.returnUrl]) {
    const safe = sanitizePostAuthPath(candidate);
    if (!safe) continue;

    const asLesson = parseLessonPath(safe);
    if (asLesson) return asLesson.path;

    try {
      const parsed = new URL(safe, "https://codexa.local");
      if (parsed.pathname === "/dashboard") {
        const nestedLesson = parseLessonPath(parsed.searchParams.get("lesson"));
        if (nestedLesson) return nestedLesson.path;
      }
    } catch {
      // Ignore invalid URL
    }
  }

  return null;
}

/**
 * Unifies `next`, `returnUrl`, and `lesson` query parameters into a safe internal redirect path.
 */
export function resolvePostAuthRedirect(params: {
  lesson?: string | null;
  next?: string | null;
  returnUrl?: string | null;
}): string {
  const directLesson = parseLessonPath(params.lesson);
  if (directLesson) {
    return buildDashboardHref(directLesson.path);
  }

  for (const candidate of [params.next, params.returnUrl]) {
    const safeCandidate = sanitizePostAuthPath(candidate);
    if (safeCandidate) {
      return safeCandidate;
    }
  }

  return "/dashboard";
}

/**
 * Resolves the post-authentication redirect path based on the server-verified role.
 * Admins default to `/admin` unless an explicit non-default destination was requested.
 * Students are never redirected to `/admin` routes.
 */
export function resolveRoleAwarePostAuthRedirect(
  role: "admin" | "student",
  requestedDestination?: string | null
): string {
  const safeDestination =
    sanitizePostAuthPath(requestedDestination) ?? "/dashboard";

  if (role === "admin") {
    return safeDestination === "/dashboard" ? "/admin" : safeDestination;
  }

  if (
    safeDestination === "/admin" ||
    safeDestination.startsWith("/admin/") ||
    safeDestination.startsWith("/admin?")
  ) {
    return "/dashboard";
  }

  return safeDestination;
}

/**
 * Builds an auth link (/login or /register) that preserves an intended destination safely.
 */
export function buildAuthHref(
  route: "/login" | "/register",
  destination?: string | null
): string {
  const safeDest = sanitizePostAuthPath(destination);
  if (!safeDest || safeDest === "/dashboard") {
    return route;
  }
  return `${route}?next=${encodeURIComponent(safeDest)}`;
}
