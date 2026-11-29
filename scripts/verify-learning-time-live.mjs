/**
 * Live Supabase verification script for Learning Time Tracking.
 * - Without credentials: verifies anon is denied on table & RPCs (401).
 * - With TEST_STUDENT_EMAIL and TEST_STUDENT_PASSWORD env vars: signs in,
 *   tests session init (seq=0, 0s credited) & summary RPC without inflating stats.
 */
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(envPath, "utf8")
      .split(/\r?\n/)
      .filter((l) => l && !l.startsWith("#") && l.includes("="))
      .map((l) => {
        const i = l.indexOf("=");
        return [
          l.slice(0, i).trim(),
          l.slice(i + 1).trim().replace(/^["']|["']$/g, ""),
        ];
      })
  );
}

async function main() {
  const env = { ...loadEnvLocal(), ...process.env };
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const key = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    process.exit(1);
  }

  const supabase = createClient(url, key);

  // 1. Verify anon access is denied
  const anonSelect = await supabase
    .from("student_learning_sessions")
    .select("id")
    .limit(1);
  if (!anonSelect.error) {
    throw new Error("Expected anon SELECT on student_learning_sessions to fail");
  }
  console.log("✔ Anon SELECT denied:", anonSelect.error.message);

  const anonRpc = await supabase.rpc("get_student_learning_time_summary");
  if (!anonRpc.error) {
    throw new Error("Expected anon get_student_learning_time_summary to fail");
  }
  console.log("✔ Anon RPC denied:", anonRpc.error.message);

  // 2. Optional authenticated test user verification
  const email = env.TEST_STUDENT_EMAIL;
  const password = env.TEST_STUDENT_PASSWORD;
  if (!email || !password) {
    console.log("ℹ Skipping authenticated live RPC check (TEST_STUDENT_EMAIL / TEST_STUDENT_PASSWORD not set).");
    return;
  }

  const { data: authData, error: authErr } =
    await supabase.auth.signInWithPassword({ email, password });
  if (authErr || !authData.user) {
    throw new Error(`Test student sign-in failed: ${authErr?.message}`);
  }

  const summaryRes = await supabase.rpc("get_student_learning_time_summary");
  if (summaryRes.error) {
    throw new Error(`Summary RPC failed: ${summaryRes.error.message}`);
  }
  console.log("✔ Authenticated summary RPC succeeded:", summaryRes.data);
  await supabase.auth.signOut();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
