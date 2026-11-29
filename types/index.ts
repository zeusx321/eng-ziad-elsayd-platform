export interface Course {
  id: string;
  title: string;
  slug: string;
  description?: string;
  subject?: string;
  grade: string;
  track: string;
  price: number | string;
  thumbnail_url?: string | null;
  lessons_count?: number;
  is_published?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface CoursePlan {
  id: string;
  course_id: string;
  term: number | string;
  billing_period: string;
  unit_number?: number | null;
  price: number;
  lesson_count?: number | null;
  is_available?: boolean | null;
  month_number?: number | null;
  academic_year?: string | null;
  created_at?: string;
}

export interface CourseOutcome {
  id: string;
  course_id: string;
  title: string;
  position: number;
  created_at?: string;
}

export interface CourseSection {
  id: string;
  course_id: string;
  title: string;
  thumbnail_url?: string | null;
  description?: string | null;
  position: number;
  created_at?: string;
  is_free: boolean;
}

export interface LessonKitResource {
  id: string;
  title: string;
  description?: string | null;
  lesson_number: number;
  section_id: string | null;
  is_published: boolean;
  video_url?: string | null;
  solution_url?: string | null;
}

export interface LessonPublicMeta {
  id: string;
  course_id: string;
  section_id: string | null;
  title: string;
  description?: string | null;
  lesson_number: number;
  is_published: boolean;
}

export interface AdminCourseOption {
  id: string;
  title: string;
  slug: string;
  track: string;
  grade: string;
  is_published: boolean;
}

export interface AdminCourseSection {
  id: string;
  course_id: string;
  title: string;
  description?: string | null;
  position: number;
  is_free: boolean;
  lessons_count: number;
}

export interface AdminLessonItem {
  id: string;
  course_id: string;
  section_id: string;
  title: string;
  description?: string | null;
  lesson_number: number;
  is_published: boolean;
  created_at?: string | null;
}

export interface CourseReview {
  id: string;
  course_id: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
  student_id?: string | null;
}

export interface CourseCardProps {
  course: Course;
  idx?: number;
}

export interface QuestionOption {
  key: "A" | "B" | "C" | "D";
  text: string;
}

export interface QuizQuestion {
  id: number;
  label: string;
  title: string;
  options: QuestionOption[];
  correctKey: "A" | "B" | "C" | "D";
}

export interface QuizSavedResult {
  answers: Record<number, "A" | "B" | "C" | "D">;
  score: number;
  completed: boolean;
}

export interface StudentProfileRecord {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  parent_phone?: string | null;
  role?: string | null;
  created_at?: string | null;
}

export interface StudentSubscriptionRecord {
  id: string;
  student_id: string;
  plan_id: string;
  status: string | null;
  starts_at: string | null;
  expires_at: string | null;
  created_at: string | null;
}

export interface CoursePlanSectionRecord {
  id?: string;
  plan_id: string;
  section_id: string;
}

export interface LessonProgressRecord {
  id: string;
  student_id: string;
  lesson_id: string;
  video_completed: boolean | null;
  completed_at: string | null;
  updated_at: string | null;
}

export type StudentAccessType =
  | "free_unit"
  | "unit_subscription"
  | "full_term"
  | "legacy_plan";

export interface DashboardLessonItem {
  id: string;
  course_id: string;
  section_id: string;
  title: string;
  lesson_number: number;
  is_published: boolean;
  isCompleted: boolean;
  isVideoCompleted: boolean;
  completedAt: string | null;
  updatedAt: string | null;
  href: string;
}

export interface DashboardUnitProgress {
  sectionId: string;
  courseId: string;
  title: string;
  thumbnailUrl: string | null;
  enrolledAt: string | null;
  position: number;
  isFree: boolean;
  accessType: StudentAccessType;
  totalLessonsCount: number;
  completedLessonsCount: number;
  videoCompletedCount: number;
  progressPercent: number;
  nextLessonHref: string | null;
  nextLessonTitle: string | null;
}

export interface DashboardCourseAccessCard {
  key: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  track: string;
  grade: string;
  accessType: StudentAccessType;
  planLabel: string;
  expiresAt: string | null;
  units: DashboardUnitProgress[];
  totalLessonsCount: number;
  completedLessonsCount: number;
  progressPercent: number;
  continueHref: string | null;
  continueLabel: string | null;
}

export interface ContinueLearningTarget {
  source: "intended" | "progress";
  lessonId: string;
  lessonTitle: string;
  lessonNumber: number;
  unitNumber: number;
  unitTitle: string;
  courseTitle: string;
  courseSlug: string;
  track: string;
  href: string;
  hasAccess: boolean;
  isFreeUnit: boolean;
  isCompleted: boolean;
}

export interface AssessmentAttemptSummary {
  id: string;
  assessmentTitle: string;
  lessonTitle: string | null;
  unitTitle: string | null;
  courseTitle: string | null;
  track: string | null;
  score: number | null;
  total: number | null;
  submittedAt: string | null;
  status: string | null;
}
