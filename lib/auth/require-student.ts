import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { buildAuthHref } from "@/lib/auth/redirects";

export interface StudentSessionContext {
  user: User | null;
  supabase: Awaited<ReturnType<typeof createClient>>;
}

/**
 * Deduplicated per-request server session lookup for student routes.
 */
export const getStudentSession = cache(
  async (): Promise<StudentSessionContext> => {
    const supabase = await createClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return { user: null, supabase };
    }

    return { user, supabase };
  }
);

/**
 * Enforces authenticated student session and redirects safely preserving `nextDestination`.
 */
export async function requireStudent(nextDestination: string = "/dashboard") {
  const { user, supabase } = await getStudentSession();
  if (!user) {
    redirect(buildAuthHref("/login", nextDestination));
  }
  return { user, supabase };
}
