import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/server";
import { SignupForm } from "./signup-form";

export default async function SignupPage() {
  const supabase = await createClient();
  const { data: signupOpen } = await supabase.rpc("signup_open");

  return (
    <AuthShell>
      {signupOpen === false ? (
        <Card>
          <CardHeader>
            <CardTitle>Shop already set up</CardTitle>
            <CardDescription>
              This shop already has an owner. Ask the owner to add you as staff.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link href="/login" className="text-sm font-medium underline">
              Go to login
            </Link>
          </CardContent>
        </Card>
      ) : (
        <SignupForm />
      )}
    </AuthShell>
  );
}
