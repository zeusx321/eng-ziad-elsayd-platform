import { NextResponse } from "next/server";
import type { EmailOtpType, User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import {
  buildAuthHref,
  resolvePostAuthRedirect,
  resolveRoleAwarePostAuthRedirect,
} from "@/lib/auth/redirects";
import { resolveUserAdminMembership } from "@/lib/auth/require-admin";

async function buildPostCallbackRedirect(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: User | null | undefined,
  requestedDestination: string,
  origin: string
): Promise<NextResponse> {
  let resolvedUser = user ?? null;
  if (!resolvedUser) {
    const {
      data: { user: sessionUser },
    } = await supabase.auth.getUser();
    resolvedUser = sessionUser ?? null;
  }

  if (!resolvedUser) {
    const loginUrl = new URL(
      buildAuthHref("/login", requestedDestination),
      origin
    );
    loginUrl.searchParams.set("error", "auth-code-error");
    return NextResponse.redirect(loginUrl.toString());
  }

  const membership = await resolveUserAdminMembership(supabase, resolvedUser);

  if (membership.status === "error") {
    console.error(
      `[auth/callback] Role check failed for user ${resolvedUser.id}:`,
      membership.error
    );
    const loginUrl = new URL(
      buildAuthHref("/login", requestedDestination),
      origin
    );
    loginUrl.searchParams.set("error", "role-check-failed");
    return NextResponse.redirect(loginUrl.toString());
  }

  const finalDestination = resolveRoleAwarePostAuthRedirect(
    membership.status,
    requestedDestination
  );
  return NextResponse.redirect(`${origin}${finalDestination}`);
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  const destination = resolvePostAuthRedirect({
    lesson: searchParams.get("lesson"),
    next: searchParams.get("next"),
    returnUrl: searchParams.get("returnUrl"),
  });

  const supabase = await createClient();

  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return buildPostCallbackRedirect(supabase, data.user, destination, origin);
    }
  }

  if (tokenHash && type) {
    const { data, error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (!error) {
      return buildPostCallbackRedirect(supabase, data.user, destination, origin);
    }
  }

  const loginUrl = new URL(buildAuthHref("/login", destination), origin);
  loginUrl.searchParams.set("error", "auth-code-error");
  return NextResponse.redirect(loginUrl.toString());
}
