import { redirectIfAuthenticated } from "@/lib/auth/require-admin";
import RegisterFormClient from "@/components/auth/RegisterFormClient";

export const dynamic = "force-dynamic";

interface RegisterPageProps {
  searchParams: Promise<{
    lesson?: string;
    next?: string;
    returnUrl?: string;
  }>;
}

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const params = await searchParams;
  await redirectIfAuthenticated(params);
  return <RegisterFormClient />;
}
