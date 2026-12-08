"use client";

import { useActionState } from "react";
import Link from "next/link";
import { login } from "@/app/auth/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { keepValuesOnSubmit } from "@/lib/form";

export function LoginForm({ notice, showSignup }: { notice?: string; showSignup: boolean }) {
  const [state, action, pending] = useActionState(login, undefined);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Log in</CardTitle>
        <CardDescription>Use your email and password.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={action} onSubmit={keepValuesOnSubmit(action)} className="flex flex-col gap-4">
          {notice && <p className="text-sm text-amber-700">{notice}</p>}
          <div className="grid gap-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required />
          </div>
          {state?.error && <p className="text-sm text-destructive">{state.error}</p>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Logging in…" : "Log in"}
          </Button>
          {showSignup && (
            <p className="text-center text-sm text-muted-foreground">
              New shop?{" "}
              <Link href="/signup" className="font-medium text-foreground underline">
                Create account
              </Link>
            </p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
