import { redirectIfAuthenticated } from "@/lib/auth/require-admin";
import LoginFormClient from "@/components/auth/LoginFormClient";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    lesson?: string;
    next?: string;
    returnUrl?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  await redirectIfAuthenticated(params);
  return <LoginFormClient />;
}
