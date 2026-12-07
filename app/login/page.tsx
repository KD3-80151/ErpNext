import { AuthShell } from "@/components/auth-shell";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: signupOpen } = await supabase.rpc("signup_open");

  return (
    <AuthShell>
      <LoginForm
        showSignup={signupOpen !== false}
        notice={error === "confirm" ? "That confirmation link is invalid or expired. Try logging in." : undefined}
      />
    </AuthShell>
  );
}
