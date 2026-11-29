import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import type {
  Course,
  CoursePlan,
  CoursePlanSectionRecord,
  CourseSection,
  LessonPublicMeta,
} from "../types";
import {
  buildCoursePlanPresentations,
  getDisplayableCoursePlans,
} from "../lib/courses/plan-utils";
import {
  buildAuthHref,
  buildUnitDashboardHref,
  parseLessonPath,
  resolvePostAuthRedirect,
  sanitizeInternalPath,
  sanitizePostAuthPath,
} from "../lib/auth/redirects";
import { getLessonKitHref } from "../lib/lessons/validation";
import { checkStudentSectionAccess } from "../lib/student/access";
import { getStudentDashboardData } from "../lib/student/dashboard-data";
import { enrollCurrentStudentInFreeUnit } from "../lib/student/enroll-free-unit";
import EnrollmentCard from "../components/course-details/EnrollmentCard";
import CourseCurriculum from "../components/course-details/CourseCurriculum";
import { UnitDashboardView } from "../components/dashboard/UnitDashboardView";

const GENERAL_COURSE: Course = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "البرمجة والذكاء الاصطناعي - تانية ثانوي - عام عربي",
  slug: "full-term-grade-2-general-programming",
  track: "general",
  grade: "grade_2",
  price: 350,
  is_published: true,
};

const LANGUAGES_COURSE: Course = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Programming & AI - Grade 2 - Languages",
  slug: "month-1-grade-2-languages-programming",
  track: "languages",
  grade: "grade_2",
  price: 350,
  is_published: true,
};

const GEN_SEC_1: CourseSection = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
  course_id: GENERAL_COURSE.id,
  title: "تكنولوجيا المعلومات والمجتمع",
  position: 1,
  is_free: true,
  thumbnail_url: "https://example.test/general-unit-1.jpg",
};

const GEN_SEC_2: CourseSection = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
  course_id: GENERAL_COURSE.id,
  title: "الأمن السيبراني",
  position: 2,
  is_free: false,
};

const GEN_SEC_3: CourseSection = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
  course_id: GENERAL_COURSE.id,
  title: "تطبيقات الويب",
  position: 3,
  is_free: false,
};

const GEN_SEC_4: CourseSection = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa4",
  course_id: GENERAL_COURSE.id,
  title: "تصميم الويب والوسائط",
  position: 4,
  is_free: false,
};

const LANG_SEC_1: CourseSection = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1",
  course_id: LANGUAGES_COURSE.id,
  title: "Information Technology and Society",
  position: 1,
  is_free: true,
};

const LANG_SEC_2: CourseSection = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2",
  course_id: LANGUAGES_COURSE.id,
  title: "Cybersecurity",
  position: 2,
  is_free: false,
};

const GENERAL_SECTIONS = [GEN_SEC_1, GEN_SEC_2, GEN_SEC_3, GEN_SEC_4];

const GENERAL_LESSONS: LessonPublicMeta[] = [
  {
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    course_id: GENERAL_COURSE.id,
    section_id: GEN_SEC_1.id,
    title: "تطور تكنولوجيا المعلومات",
    lesson_number: 1,
    is_published: true,
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc2",
    course_id: GENERAL_COURSE.id,
    section_id: GEN_SEC_1.id,
    title: "كيف يعمل الذكاء الاصطناعي",
    lesson_number: 2,
    is_published: true,
  },
  {
    id: "cccccccc-cccc-4ccc-8ccc-ccccccccccc3",
    course_id: GENERAL_COURSE.id,
    section_id: GEN_SEC_2.id,
    title: "التشفير والمصادقة",
    lesson_number: 1,
    is_published: true,
  },
];

const LANGUAGES_LESSONS: LessonPublicMeta[] = [
  {
    id: "dddddddd-dddd-4ddd-8ddd-ddddddddddd1",
    course_id: LANGUAGES_COURSE.id,
    section_id: LANG_SEC_1.id,
    title: "Evolution of Information Technology",
    lesson_number: 1,
    is_published: true,
  },
];

const GENERAL_PLANS: CoursePlan[] = [
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee9",
    course_id: GENERAL_COURSE.id,
    term: 1,
    billing_period: "monthly",
    unit_number: null,
    month_number: 1,
    price: 160,
    lesson_count: 12,
    is_available: false,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5",
    course_id: GENERAL_COURSE.id,
    term: 1,
    billing_period: "term",
    unit_number: null,
    price: 350,
    lesson_count: 14,
    is_available: false,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3",
    course_id: GENERAL_COURSE.id,
    term: 1,
    billing_period: "unit",
    unit_number: 3,
    price: 110,
    lesson_count: 3,
    is_available: false,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1",
    course_id: GENERAL_COURSE.id,
    term: 1,
    billing_period: "unit",
    unit_number: 1,
    price: 0,
    lesson_count: 2,
    is_available: false,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4",
    course_id: GENERAL_COURSE.id,
    term: 1,
    billing_period: "unit",
    unit_number: 4,
    price: 120,
    lesson_count: 4,
    is_available: false,
  },
  {
    id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2",
    course_id: GENERAL_COURSE.id,
    term: 1,
    billing_period: "unit",
    unit_number: 2,
    price: 100,
    lesson_count: 3,
    is_available: false,
  },
];

const GENERAL_PLAN_SECTIONS: CoursePlanSectionRecord[] = [
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1", section_id: GEN_SEC_1.id },
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee2", section_id: GEN_SEC_2.id },
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee3", section_id: GEN_SEC_3.id },
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee4", section_id: GEN_SEC_4.id },
  // Full term covers free section + all paid sections
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5", section_id: GEN_SEC_1.id },
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5", section_id: GEN_SEC_2.id },
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5", section_id: GEN_SEC_3.id },
  { plan_id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee5", section_id: GEN_SEC_4.id },
];

function createMockSupabase(tables: Record<string, Array<Record<string, unknown>>>): SupabaseClient {
  return {
    from(tableName: string) {
      let rows = [...(tables[tableName] || [])];
      let singleMode: "maybeSingle" | "single" | null = null;

      const builder = {
        select() {
          return builder;
        },
        eq(col: string, val: unknown) {
          rows = rows.filter((r) => r[col] === val);
          return builder;
        },
        in(col: string, vals: unknown[]) {
          rows = rows.filter((r) => vals.includes(r[col]));
          return builder;
        },
        order(col: string, opts?: { ascending?: boolean }) {
          const asc = opts?.ascending !== false;
          rows.sort((a, b) => {
            const av = a[col] as number | string;
            const bv = b[col] as number | string;
            if (av === bv) return 0;
            return asc ? (av > bv ? 1 : -1) : av < bv ? 1 : -1;
          });
          return builder;
        },
        limit(count: number) {
          rows = rows.slice(0, count);
          return builder;
        },
        maybeSingle() {
          singleMode = "maybeSingle";
          return builder;
        },
        single() {
          singleMode = "single";
          return builder;
        },
        then(resolve: (val: { data: unknown; error: null }) => void) {
          if (singleMode === "maybeSingle" || singleMode === "single") {
            resolve({ data: rows[0] ?? null, error: null });
          } else {
            resolve({ data: rows, error: null });
          }
        },
      };

      return builder;
    },
  } as unknown as SupabaseClient;
}

function createEnrollmentSupabase(userId: string | null, section: CourseSection) {
  const enrollments: Array<Record<string, unknown>> = [];
  const course = { id: section.course_id, is_published: true };
  const client = {
    auth: { getUser: async () => ({ data: { user: userId ? { id: userId } : null }, error: null }) },
    from(tableName: string) {
      let rows: Array<Record<string, unknown>> = tableName === "courses" ? [course]
        : tableName === "course_sections" ? [section as unknown as Record<string, unknown>]
        : enrollments;
      const builder: Record<string, unknown> = {};
      builder.select = () => builder;
      builder.eq = (column: string, value: unknown) => {
        rows = rows.filter((row) => (row as Record<string, unknown>)[column] === value);
        return builder;
      };
      builder.maybeSingle = () => builder;
      builder.upsert = (values: Record<string, unknown>) => {
        if (tableName === "student_unit_enrollments" && userId &&
          !enrollments.some((row) => row.student_id === userId && row.section_id === values.section_id)) {
          enrollments.push({ id: `enrollment-${enrollments.length + 1}`, enrolled_at: "2026-11-28T00:00:00.000Z", ...values });
        }
        return builder;
      };
      builder.then = (resolve: (result: { data: unknown; error: null }) => void) => {
        resolve({ data: rows[0] ?? null, error: null });
      };
      return builder;
    },
  };
  return { client: client as unknown as SupabaseClient, enrollments };
}

test("Free enrollment is owner-bound and idempotent; paid units are rejected", async () => {
  const studentId = "99999999-9999-4999-8999-999999999999";
  const { client, enrollments } = createEnrollmentSupabase(studentId, GEN_SEC_1);
  const first = await enrollCurrentStudentInFreeUnit(client, GENERAL_COURSE.id, GEN_SEC_1.id);
  const repeated = await enrollCurrentStudentInFreeUnit(client, GENERAL_COURSE.id, GEN_SEC_1.id);

  assert.equal(first.ok, true);
  assert.equal(repeated.ok, true);
  assert.equal(enrollments.length, 1);
  assert.equal(enrollments[0].student_id, studentId);

  const concurrent = createEnrollmentSupabase(studentId, GEN_SEC_1);
  const parallelResults = await Promise.all(
    Array.from({ length: 8 }, () =>
      enrollCurrentStudentInFreeUnit(concurrent.client, GENERAL_COURSE.id, GEN_SEC_1.id)
    )
  );
  assert.ok(parallelResults.every((result) => result.ok));
  assert.equal(concurrent.enrollments.length, 1);

  const paid = await enrollCurrentStudentInFreeUnit(client, GENERAL_COURSE.id, GEN_SEC_2.id);
  assert.deepEqual(paid, { ok: false, reason: "not_enrollable" });
  assert.equal(enrollments.length, 1);

  const anonymous = createEnrollmentSupabase(null, GEN_SEC_1);
  assert.deepEqual(
    await enrollCurrentStudentInFreeUnit(anonymous.client, GENERAL_COURSE.id, GEN_SEC_1.id),
    { ok: false, reason: "unauthenticated" }
  );
  assert.equal(anonymous.enrollments.length, 0);
});

test("Dashboard lists persisted free enrollments, not units inferred from progress", async () => {
  const studentId = "99999999-9999-4999-8999-999999999999";
  const user = { id: studentId, email: "a@test.com", user_metadata: {} } as unknown as User;
  const baseTables = {
    courses: [GENERAL_COURSE] as unknown as Array<Record<string, unknown>>,
    course_sections: [GEN_SEC_1] as unknown as Array<Record<string, unknown>>,
    lessons: GENERAL_LESSONS.slice(0, 1) as unknown as Array<Record<string, unknown>>,
    lesson_progress: [{
      id: "progress-1",
      student_id: studentId,
      lesson_id: GENERAL_LESSONS[0].id,
      video_completed: true,
      completed_at: "2026-11-27T00:00:00.000Z",
      updated_at: "2026-11-27T00:00:00.000Z",
    }],
  };

  const progressOnly = await getStudentDashboardData(
    createMockSupabase(baseTables),
    user
  );
  assert.equal(progressOnly.courseCards.length, 0);

  const enrolled = await getStudentDashboardData(
    createMockSupabase({
      ...baseTables,
      student_unit_enrollments: [{
        id: "enrollment-1",
        student_id: studentId,
        section_id: GEN_SEC_1.id,
        enrolled_at: "2026-11-28T00:00:00.000Z",
      }],
    }),
    user
  );
  assert.equal(enrolled.courseCards.length, 1);
  assert.equal(enrolled.courseCards[0].units[0].thumbnailUrl, GEN_SEC_1.thumbnail_url);
  assert.equal(enrolled.courseCards[0].units[0].enrolledAt, "2026-11-28T00:00:00.000Z");
  assert.equal(enrolled.courseCards[0].units[0].progressPercent, 100);
});

test("1-5. Displays all 5 plans in order, marks Unit 1 free with enabled CTA, keeps Term & paid plans disabled", () => {
  const displayable = getDisplayableCoursePlans(GENERAL_PLANS);
  assert.equal(displayable.length, 5);
  assert.deepEqual(
    displayable.map((p) => (p.billing_period === "term" ? "term" : p.unit_number)),
    [1, 2, 3, 4, "term"]
  );

  const presentations = buildCoursePlanPresentations({
    courseId: GENERAL_COURSE.id,
    plans: displayable,
    sections: GENERAL_SECTIONS,
    planSections: GENERAL_PLAN_SECTIONS,
    lessons: GENERAL_LESSONS,
  });

  // Unit 1 is free even when is_available = false
  assert.equal(presentations[0].isFreeUnit, true);
  assert.equal(presentations[0].freeSection?.id, GEN_SEC_1.id);

  // Units 2, 3, 4 are paid
  assert.equal(presentations[1].isFreeUnit, false);
  assert.equal(presentations[2].isFreeUnit, false);
  assert.equal(presentations[3].isFreeUnit, false);

  // Full Term covers Unit 1 + Units 2-4, so it MUST remain paid
  assert.equal(presentations[4].isFullTerm, true);
  assert.equal(presentations[4].isFreeUnit, false);

  // Render EnrollmentCard (Arabic general track, anonymous)
  const html = renderToStaticMarkup(
    React.createElement(EnrollmentCard, {
      course: GENERAL_COURSE,
      plans: displayable,
      sections: GENERAL_SECTIONS,
      planSections: GENERAL_PLAN_SECTIONS,
      lessons: GENERAL_LESSONS,
      isAuthenticated: false,
      hasFreeUnit: true,
    })
  );

  assert.match(html, /الوحدة الأولى/);
  assert.match(html, /الوحدة الثانية/);
  assert.match(html, /الوحدة الثالثة/);
  assert.match(html, /الوحدة الرابعة/);
  assert.match(html, /الترم الأول كامل/);
  assert.doesNotMatch(html, /اشتراك الشهر/);
  assert.match(html, /مجاني/);
  assert.match(html, /ابدأ الوحدة مجانًا/);
  assert.match(html, /(100|١٠٠)/);
  assert.match(html, /(350|٣٥٠)/);

  // Paid plan only (no free unit selected) keeps CTA disabled
  const paidOnlyHtml = renderToStaticMarkup(
    React.createElement(EnrollmentCard, {
      course: GENERAL_COURSE,
      plans: [GENERAL_PLANS[1]], // Full term only
      sections: GENERAL_SECTIONS,
      planSections: GENERAL_PLAN_SECTIONS,
      lessons: GENERAL_LESSONS,
      isAuthenticated: true,
      hasFreeUnit: false,
    })
  );
  assert.match(paidOnlyHtml, /disabled=""/);
  assert.match(paidOnlyHtml, /الاشتراك متاح قريبًا/);
  assert.doesNotMatch(paidOnlyHtml, /ابدأ الوحدة مجانًا/);
});

test("6-8. Anonymous users redirect to Login with safe return URL; authenticated users link directly to Unit Dashboard with lesson preserved", () => {
  const unitHref = buildUnitDashboardHref({
    courseId: GENERAL_COURSE.id,
    sectionId: GEN_SEC_1.id,
  });
  assert.equal(
    unitHref,
    `/learn/${GENERAL_COURSE.id}/unit/${GEN_SEC_1.id}`
  );

  const unitLessonHref = buildUnitDashboardHref({
    courseId: GENERAL_COURSE.id,
    sectionId: GEN_SEC_1.id,
    lessonId: GENERAL_LESSONS[1].id,
  });
  assert.equal(
    unitLessonHref,
    `/learn/${GENERAL_COURSE.id}/unit/${GEN_SEC_1.id}?lesson=${GENERAL_LESSONS[1].id}`
  );

  // Start Free Unit submits the selected section to the shared server action.
  const anonEnrollHtml = renderToStaticMarkup(
    React.createElement(EnrollmentCard, {
      course: GENERAL_COURSE,
      plans: getDisplayableCoursePlans(GENERAL_PLANS),
      sections: GENERAL_SECTIONS,
      planSections: GENERAL_PLAN_SECTIONS,
      lessons: GENERAL_LESSONS,
      isAuthenticated: false,
      hasFreeUnit: true,
    })
  );
  assert.match(anonEnrollHtml, /name="courseId"/);
  assert.match(anonEnrollHtml, new RegExp(`name="sectionId" value="${GEN_SEC_1.id}"`));

  // The CTA uses the same server action for authenticated and anonymous visitors.
  const authEnrollHtml = renderToStaticMarkup(
    React.createElement(EnrollmentCard, {
      course: GENERAL_COURSE,
      plans: getDisplayableCoursePlans(GENERAL_PLANS),
      sections: GENERAL_SECTIONS,
      planSections: GENERAL_PLAN_SECTIONS,
      lessons: GENERAL_LESSONS,
      isAuthenticated: true,
      hasFreeUnit: true,
    })
  );
  assert.match(authEnrollHtml, /name="sectionId"/);
  assert.doesNotMatch(authEnrollHtml, /\/resources\//);

  // Watch Lesson preserves its exact lesson ID in the shared server action.
  const anonCurrHtml = renderToStaticMarkup(
    React.createElement(CourseCurriculum, {
      courseId: GENERAL_COURSE.id,
      track: GENERAL_COURSE.track,
      sections: GENERAL_SECTIONS,
      lessons: GENERAL_LESSONS,
      isAuthenticated: false,
      accessibleSectionIds: [],
    })
  );
  assert.match(anonCurrHtml, new RegExp(`name="lessonId" value="${GENERAL_LESSONS[1].id}"`));

  const authCurrHtml = renderToStaticMarkup(
    React.createElement(CourseCurriculum, {
      courseId: GENERAL_COURSE.id,
      track: GENERAL_COURSE.track,
      sections: GENERAL_SECTIONS,
      lessons: GENERAL_LESSONS,
      isAuthenticated: true,
      accessibleSectionIds: [],
    })
  );
  assert.match(authCurrHtml, new RegExp(`name="lessonId" value="${GENERAL_LESSONS[1].id}"`));
  assert.doesNotMatch(authCurrHtml, /\/resources\//);
  assert.doesNotMatch(authCurrHtml, /\/dashboard\?lesson=/);
});

test("9 & 13. Return URL sanitization prevents open redirects and auth redirect loops", () => {
  assert.equal(sanitizeInternalPath("https://evil.com"), null);
  assert.equal(sanitizeInternalPath("//evil.com/path"), null);
  assert.equal(sanitizeInternalPath("/\\evil.com"), null);
  assert.equal(sanitizeInternalPath("/dashboard\n"), null);

  assert.equal(sanitizePostAuthPath("/login"), null);
  assert.equal(sanitizePostAuthPath("/register?next=/dashboard"), null);
  assert.equal(sanitizePostAuthPath("/auth/callback?code=123"), null);

  assert.equal(
    resolvePostAuthRedirect({ next: "https://evil.com" }),
    "/dashboard"
  );
  assert.equal(resolvePostAuthRedirect({ next: "/login" }), "/dashboard");
  assert.equal(buildAuthHref("/login", "/login"), "/login");
  assert.equal(buildAuthHref("/register", "/register"), "/register");

  const validUnitUrl = `/learn/${GENERAL_COURSE.id}/unit/${GEN_SEC_1.id}?lesson=${GENERAL_LESSONS[0].id}`;
  assert.equal(resolvePostAuthRedirect({ next: validUnitUrl }), validUnitUrl);
});

test("10 & 11. Direct access to paid units is blocked without active entitlement & General/Languages remain isolated", async () => {
  const studentId = "99999999-9999-4999-8999-999999999999";
  const now = Date.now();
  const future = new Date(now + 86_400_000).toISOString();
  const past = new Date(now - 86_400_000).toISOString();

  const supabase = createMockSupabase({
    course_sections: [GEN_SEC_1, GEN_SEC_2, LANG_SEC_1, LANG_SEC_2] as unknown as Array<
      Record<string, unknown>
    >,
    student_unit_enrollments: [
      { id: "enrollment-1", student_id: studentId, course_id: GENERAL_COURSE.id, section_id: GEN_SEC_1.id },
    ],
    student_subscriptions: [
      // Active subscription ONLY for General Unit 2
      {
        id: "sub-active-gen-2",
        student_id: studentId,
        plan_id: GENERAL_PLANS[5].id, // Unit 2 General
        status: "active",
        starts_at: past,
        expires_at: future,
      },
      // Pending subscription for General Unit 3 (must NOT unlock)
      {
        id: "sub-pending-gen-3",
        student_id: studentId,
        plan_id: GENERAL_PLANS[2].id,
        status: "pending",
        starts_at: past,
        expires_at: future,
      },
      // Expired subscription for General Unit 4 (must NOT unlock)
      {
        id: "sub-expired-gen-4",
        student_id: studentId,
        plan_id: GENERAL_PLANS[4].id,
        status: "active",
        starts_at: past,
        expires_at: past,
      },
    ],
    course_plans: GENERAL_PLANS as unknown as Array<Record<string, unknown>>,
    course_plan_sections: GENERAL_PLAN_SECTIONS as unknown as Array<
      Record<string, unknown>
    >,
  });

  // A free unit is accessible only after persistent enrollment.
  const freeAccess = await checkStudentSectionAccess(
    supabase,
    studentId,
    GEN_SEC_1.id,
    GENERAL_COURSE.id
  );
  assert.equal(freeAccess.hasAccess, true);
  assert.equal(freeAccess.isFree, true);

  const notEnrolledAccess = await checkStudentSectionAccess(
    createMockSupabase({ course_sections: [GEN_SEC_1] as unknown as Array<Record<string, unknown>> }),
    studentId,
    GEN_SEC_1.id,
    GENERAL_COURSE.id
  );
  assert.equal(notEnrolledAccess.hasAccess, false);

  // Free unit NOT accessible when unauthenticated
  const anonFreeAccess = await checkStudentSectionAccess(
    supabase,
    null,
    GEN_SEC_1.id,
    GENERAL_COURSE.id
  );
  assert.equal(anonFreeAccess.hasAccess, false);

  // Paid unit 2 accessible with active subscription
  const paid2Access = await checkStudentSectionAccess(
    supabase,
    studentId,
    GEN_SEC_2.id,
    GENERAL_COURSE.id
  );
  assert.equal(paid2Access.hasAccess, true);

  // Paid unit 3 blocked (pending subscription)
  const paid3Access = await checkStudentSectionAccess(
    supabase,
    studentId,
    GEN_SEC_3.id,
    GENERAL_COURSE.id
  );
  assert.equal(paid3Access.hasAccess, false);

  // Cross-course isolation: General section checked with Languages courseId MUST fail
  const crossCourseAccess = await checkStudentSectionAccess(
    supabase,
    studentId,
    GEN_SEC_2.id,
    LANGUAGES_COURSE.id
  );
  assert.equal(crossCourseAccess.hasAccess, false);

  // Languages paid section remains locked even when student has General subscription
  const langPaidAccess = await checkStudentSectionAccess(
    supabase,
    studentId,
    LANG_SEC_2.id,
    LANGUAGES_COURSE.id
  );
  assert.equal(langPaidAccess.hasAccess, false);

  // UnitDashboardView in locked state hides video URLs and shows locked prompt
  const lockedViewHtml = renderToStaticMarkup(
    React.createElement(UnitDashboardView, {
      course: GENERAL_COURSE,
      section: GEN_SEC_2,
      lessons: [GENERAL_LESSONS[2]],
      selectedLesson: GENERAL_LESSONS[2],
      explanationVideoUrl: null,
      solutionVideoUrl: null,
      hasAccess: false,
      isFreeUnit: false,
    })
  );
  assert.match(lockedViewHtml, /هذه الوحدة مخصصة للمشتركين/);
  assert.doesNotMatch(lockedViewHtml, /youtube-nocookie\.com/);
});

test("12. Existing public Resources routes helpers remain functional", () => {
  const hrefGeneral = getLessonKitHref("general", 1, 2);
  const hrefLang = getLessonKitHref("languages", 1, 1);
  assert.equal(hrefGeneral, "/resources/general/1/2");
  assert.equal(hrefLang, "/resources/languages/1/1");
  assert.equal(parseLessonPath(hrefGeneral)?.track, "general");
  assert.equal(parseLessonPath(hrefLang)?.unitNumber, 1);
});

test("14 & 15. No duplicate course/unit cards in dashboard data & responsive RTL/LTR Unit Dashboard rendering", async () => {
  const studentId = "99999999-9999-4999-8999-999999999999";
  const future = new Date(Date.now() + 86_400_000).toISOString();
  const past = new Date(Date.now() - 86_400_000).toISOString();

  const supabase = createMockSupabase({
    profiles: [{ id: studentId, full_name: "أحمد علي", email: "a@test.com" }],
    courses: [GENERAL_COURSE, LANGUAGES_COURSE] as unknown as Array<
      Record<string, unknown>
    >,
    course_sections: [
      GEN_SEC_1,
      GEN_SEC_2,
      GEN_SEC_3,
      GEN_SEC_4,
      LANG_SEC_1,
    ] as unknown as Array<Record<string, unknown>>,
    student_unit_enrollments: [
      { id: "enrollment-1", student_id: studentId, section_id: GEN_SEC_1.id, enrolled_at: past },
    ],
    lessons: [...GENERAL_LESSONS, ...LANGUAGES_LESSONS] as unknown as Array<
      Record<string, unknown>
    >,
    lesson_progress: [
      {
        id: "prog-1",
        student_id: studentId,
        lesson_id: GENERAL_LESSONS[0].id, // inside GEN_SEC_1 (also covered by Full Term!)
        video_completed: true,
        completed_at: past,
        updated_at: past,
      },
    ],
    student_subscriptions: [
      {
        id: "sub-term-gen",
        student_id: studentId,
        plan_id: GENERAL_PLANS[1].id, // Full term General
        status: "active",
        starts_at: past,
        expires_at: future,
      },
    ],
    course_plans: GENERAL_PLANS as unknown as Array<Record<string, unknown>>,
    course_plan_sections: GENERAL_PLAN_SECTIONS as unknown as Array<
      Record<string, unknown>
    >,
    assessment_attempts: [],
  });

  const data = await getStudentDashboardData(
    supabase,
    { id: studentId, email: "a@test.com", user_metadata: {} } as unknown as User
  );

  // Full Term already covers Unit 1, so no duplicate free-unit card is generated
  assert.equal(data.courseCards.length, 1);
  assert.equal(data.courseCards[0].units.length, 4);
  assert.equal(data.courseCards[0].units[0].thumbnailUrl, GEN_SEC_1.thumbnail_url);
  assert.equal(data.courseCards[0].units[0].enrolledAt, past);
  assert.ok(
    data.courseCards[0].units[0].nextLessonHref?.startsWith(
      `/learn/${GENERAL_COURSE.id}/unit/${GEN_SEC_1.id}`
    )
  );
  assert.ok(
    data.continueLearning?.href.startsWith(
      `/learn/${GENERAL_COURSE.id}/unit/${GEN_SEC_1.id}`
    )
  );

  // Responsive mobile + desktop layout & LTR Languages support in UnitDashboardView
  const langViewHtml = renderToStaticMarkup(
    React.createElement(UnitDashboardView, {
      course: LANGUAGES_COURSE,
      section: LANG_SEC_1,
      lessons: LANGUAGES_LESSONS,
      selectedLesson: LANGUAGES_LESSONS[0],
      explanationVideoUrl: null,
      solutionVideoUrl: null,
      hasAccess: true,
      isFreeUnit: true,
    })
  );
  assert.match(langViewHtml, /dir="ltr"/);
  assert.match(langViewHtml, /grid-cols-1 lg:grid-cols-12/);
  assert.match(langViewHtml, /aria-current="page"/);
  assert.match(langViewHtml, /Video Coming Soon/);
});
