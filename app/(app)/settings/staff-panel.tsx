"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { KeyRound, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addStaff, removeStaff, resetStaffPassword } from "./staff-actions";

type Member = { id: string; full_name: string | null; role: string; email: string | null; last_sign_in_at: string | null };

export function StaffPanel({ members, myId }: { members: Member[]; myId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col divide-y rounded-xl border">
        {members.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-2 px-3 py-2.5">
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {m.full_name ?? "—"} {m.id === myId && <span className="text-xs text-muted-foreground">(you)</span>}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {m.email} · {m.role === "owner" ? "Owner" : "Staff"}
                {m.last_sign_in_at ? ` · last login ${new Date(m.last_sign_in_at).toLocaleDateString("en-IN")}` : " · not logged in yet"}
              </p>
            </div>
            {m.role === "staff" && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const pw = prompt(`New password for ${m.full_name ?? m.email} (at least 8 characters, letters and numbers):`);
                    if (!pw) return;
                    start(async () => {
                      const res = await resetStaffPassword(m.id, pw);
                      if ("error" in res) toast.error(res.error);
                      else toast.success("Password changed. Tell them the new password.");
                    });
                  }}
                >
                  <KeyRound /> New password
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    if (!confirm(`Remove ${m.full_name ?? m.email}? They will not be able to log in.`)) return;
                    start(async () => {
                      const res = await removeStaff(m.id);
                      if ("error" in res) toast.error(res.error);
                      else {
                        toast.success("Staff member removed");
                        router.refresh();
                      }
                    });
                  }}
                >
                  <Trash2 /> Remove
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Add a staff member</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <Input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Staff name" />
          <Input type="email" placeholder="Email (their login)" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Staff email" autoComplete="off" />
          <Input placeholder="Starting password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Starting password" autoComplete="new-password" />
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <Button
          className="sm:w-fit"
          disabled={pending || !name.trim() || !email.trim() || !password}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await addStaff({ name, email, password });
              if ("error" in res) setError(res.error);
              else {
                toast.success(`${name} can now log in with ${email}`);
                setName("");
                setEmail("");
                setPassword("");
                router.refresh();
              }
            })
          }
        >
          <UserPlus /> Add staff
        </Button>
        <p className="text-xs text-muted-foreground">
          Staff can make bills and estimates, add stock and customers, and take photos. They cannot change rates or
          settings, cancel bills, or see reports and purchase costs.
        </p>
      </div>
    </div>
  );
}
