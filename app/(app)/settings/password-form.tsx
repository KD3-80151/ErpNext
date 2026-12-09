"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";

/** Anyone logged in can change their own password. */
export function PasswordForm() {
  const [pw, setPw] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <Input type="password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" aria-label="New password" />
        <Input type="password" placeholder="Type it again" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" aria-label="Repeat new password" />
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button
        variant="outline"
        className="sm:w-fit"
        disabled={pending || !pw}
        onClick={() =>
          start(async () => {
            setError(null);
            if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return setError("Use at least 8 characters, with letters and numbers.");
            if (pw !== again) return setError("The two passwords do not match.");
            const { error: e } = await createClient().auth.updateUser({ password: pw });
            if (e) setError(e.message);
            else {
              toast.success("Password changed");
              setPw("");
              setAgain("");
            }
          })
        }
      >
        Change password
      </Button>
    </div>
  );
}
