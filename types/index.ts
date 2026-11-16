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
  description?: string | null;
  position: number;
  created_at?: string;
  is_free?: boolean;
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
  plan_id: string;
  section_id?: string | null;
  title: string;
  description?: string | null;
  lesson_number: number;
  is_published: boolean;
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
