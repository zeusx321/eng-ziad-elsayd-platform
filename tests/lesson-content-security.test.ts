import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getPublicFreeLessonPreview,
  getStudentLessonContent,
  sanitizeLessonText,
} from "@/lib/student/lesson-content";

const VALID_LESSON_ID = "33333333-3333-4333-8333-333333333333";

function createMockSupabase(options: {
  rpcData?: unknown;
  rpcError?: { message: string } | null;
}) {
  const fromCalls: string[] = [];
  const rpcCalls: Array<{ fn: string; args: Record<string, unknown> }> = [];

  const client = {
    from(table: string) {
      fromCalls.push(table);
      throw new Error(`Unexpected direct table query to ${table}`);
    },
    async rpc(fn: string, args: Record<string, unknown>) {
      rpcCalls.push({ fn, args });
      return {
        data: options.rpcData ?? null,
        error: options.rpcError ?? null,
      };
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    fromCalls,
    rpcCalls,
  };
}

test("getStudentLessonContent rejects invalid UUIDs without calling RPC or tables", async () => {
  const { client, fromCalls, rpcCalls } = createMockSupabase({});
  const result = await getStudentLessonContent(client, "not-a-uuid");

  assert.equal(fromCalls.length, 0);
  assert.equal(rpcCalls.length, 0);
  assert.equal(result.explanationVideo.isAvailable, false);
  assert.equal(result.solutionVideo.isAvailable, false);
  assert.equal(result.lessonSummary.isAvailable, false);
  assert.equal(result.resources.length, 0);
});

test("getStudentLessonContent fails closed when unauthorized (RPC returns null or error)", async () => {
  const { client: nullClient, fromCalls } = createMockSupabase({ rpcData: null });
  const res1 = await getStudentLessonContent(nullClient, VALID_LESSON_ID);
  assert.equal(fromCalls.length, 0);
  assert.equal(res1.explanationVideo.isAvailable, false);
  assert.equal(res1.explanationVideo.videoUrl, null);
  assert.equal(res1.solutionVideo.isAvailable, false);
  assert.equal(res1.lessonSummary.isAvailable, false);

  const { client: errClient } = createMockSupabase({
    rpcError: { message: "Forbidden" },
  });
  const res2 = await getStudentLessonContent(errClient, VALID_LESSON_ID);
  assert.equal(res2.explanationVideo.isAvailable, false);
  assert.equal(res2.solutionVideo.isAvailable, false);
  assert.equal(res2.resources.length, 0);
});

test("getStudentLessonContent never exposes unpublished or progression-locked activities", async () => {
  const { client, rpcCalls, fromCalls } = createMockSupabase({
    rpcData: {
      lesson_id: VALID_LESSON_ID,
      explanation_video: {
        is_available: true,
        video_url: "https://iframe.mediadelivery.net/embed/123",
        stream_uid: "cf-uid-1",
        pretext: "Watch carefully",
        posttext: "Now solve the exercises",
      },
      solution_video: {
        is_available: false,
        video_url: "https://secret-should-not-leak.example.com",
      },
      lesson_summary: {
        is_available: false,
        written_summary: {
          id: "sum-1",
          title: "Hidden",
          content: "Secret summary",
          format: "markdown",
        },
      },
      resources: [],
    },
  });

  const result = await getStudentLessonContent(client, VALID_LESSON_ID);

  assert.equal(fromCalls.length, 0);
  assert.equal(rpcCalls.length, 1);
  assert.equal(rpcCalls[0].fn, "get_student_lesson_content");
  assert.equal(result.explanationVideo.isAvailable, true);
  assert.equal(
    result.explanationVideo.videoUrl,
    "https://iframe.mediadelivery.net/embed/123"
  );
  assert.equal(result.solutionVideo.isAvailable, false);
  assert.equal(result.solutionVideo.videoUrl, null);
  assert.equal(result.lessonSummary.isAvailable, false);
  assert.equal(result.lessonSummary.writtenSummary, null);
});

test("sanitizeLessonText strips script, iframe, inline handlers, and javascript: URIs", () => {
  const dirty =
    'Hello <script>alert(1)</script><iframe src="x"></iframe><a href="javascript:evil()" onclick="steal()">link</a> **bold**';
  const clean = sanitizeLessonText(dirty);
  assert.ok(clean);
  assert.equal(clean.includes("<script"), false);
  assert.equal(clean.includes("<iframe"), false);
  assert.equal(clean.includes("javascript:"), false);
  assert.equal(clean.includes("onclick="), false);
  assert.equal(clean.includes("**bold**"), true);
});

test("Migration locks down raw media/summaries/resources, legacy lesson URLs, and summary optionality", () => {
  const rootDir = process.cwd();
  const migrationPath = path.join(
    rootDir,
    "supabase",
    "migrations",
    "20261129120000_lesson_content_phase1.sql"
  );
  const sql = fs.readFileSync(migrationPath, "utf8");

  assert.match(
    sql,
    /REVOKE SELECT ON TABLE public\.lessons FROM PUBLIC, anon, authenticated;/
  );
  assert.match(
    sql,
    /CREATE POLICY "Admins can view lesson media"[\s\S]*?USING \(public\.is_admin\(\)\);/
  );
  assert.match(
    sql,
    /CREATE POLICY "Admins can view lesson resources"[\s\S]*?USING \(public\.is_admin\(\)\);/
  );
  assert.match(
    sql,
    /CREATE POLICY "Admins can view lesson summaries"[\s\S]*?USING \(public\.is_admin\(\)\);/
  );
  assert.match(
    sql,
    /CONSTRAINT chk_lar_summary_optional CHECK \(\s*activity_type <> 'lesson_summary' OR is_required = false\s*\)/
  );
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.is_admin\(\)/);
  assert.ok(
    sql.indexOf("CREATE OR REPLACE FUNCTION public.is_admin()") <
      sql.indexOf("CREATE OR REPLACE FUNCTION public.can_access_lesson"),
    "public.is_admin() must be defined before can_access_lesson and RLS policies"
  );
  assert.match(sql, /video_asset_id/);
  assert.match(sql, /solution_video_asset_id/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.get_student_lesson_content/);
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.get_public_free_lesson_preview/);
  assert.equal(
    sql.includes("FROM public.lesson_progress"),
    false,
    "Phase 1 resolver must not couple activity completion to legacy lesson_progress booleans"
  );
});

test("getPublicFreeLessonPreview blocks paid units without querying RPC or tables", async () => {
  const { client, fromCalls, rpcCalls } = createMockSupabase({});
  const result = await getPublicFreeLessonPreview(client, VALID_LESSON_ID, false);
  assert.equal(fromCalls.length, 0);
  assert.equal(rpcCalls.length, 0);
  assert.equal(result.explanationVideoUrl, null);
  assert.equal(result.solutionVideoUrl, null);
});

test("getStudentLessonContent only falls back to legacy URLs when RPC is missing AND allowLegacyFallback is true", async () => {
  const { client: deniedClient } = createMockSupabase({
    rpcError: { message: "permission denied for function" },
  });
  const denied = await getStudentLessonContent(deniedClient, VALID_LESSON_ID, {
    allowLegacyFallback: true,
  });
  assert.equal(denied.explanationVideo.isAvailable, false);
  assert.equal(denied.explanationVideo.videoUrl, null);
});

test("Server routes no longer query legacy lessons.video_url or lessons.solution_url directly", () => {
  const rootDir = process.cwd();
  const files = [
    path.join(rootDir, "app", "learn", "[courseId]", "unit", "[sectionId]", "page.tsx"),
    path.join(
      rootDir,
      "app",
      "resources",
      "[track]",
      "[unitNumber]",
      "[lessonNumber]",
      "page.tsx"
    ),
  ];

  for (const filePath of files) {
    const content = fs.readFileSync(filePath, "utf8");
    assert.equal(
      content.includes('.select("video_url, solution_url")'),
      false,
      `${filePath} must not query legacy video_url/solution_url directly`
    );
    assert.equal(
      content.includes("getStudentLessonContent"),
      true,
      `${filePath} must use getStudentLessonContent`
    );
  }
});
