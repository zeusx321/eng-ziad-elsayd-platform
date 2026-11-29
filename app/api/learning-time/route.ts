import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  recordLearningTimeInterval,
  validateLearningIntervalInput,
} from "@/lib/student/learning-time";

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const validated = validateLearningIntervalInput(rawBody);
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.error },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const result = await recordLearningTimeInterval(supabase, validated.data);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json(result, { status: 200 });
}
