"use client";

import { useState, useTransition } from "react";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { sendEnquiry } from "@/app/enquiry-action";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PLANS } from "@/lib/site-config";
import { selectClass } from "@/lib/stock-config";

export function EnquiryForm({ initialPlan }: { initialPlan: string }) {
  const [startedAt] = useState(() => Date.now());
  const [f, setF] = useState({ name: "", shopName: "", phone: "", city: "", plan: initialPlan, message: "", website: "" });
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((v) => ({ ...v, [k]: e.target.value }));

  if (done) {
    return (
      <div className="flex animate-in flex-col items-center gap-3 py-10 text-center duration-500 zoom-in-95 fade-in">
        <CheckCircle2 className="size-14 text-success" />
        <p className="text-xl font-bold">Thank you, {f.name.split(" ")[0]}!</p>
        <p className="max-w-sm text-muted-foreground">We will call you on {f.phone} to set up a free demo for {f.shopName}.</p>
      </div>
    );
  }

  return (
    <form
      className="grid gap-3 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await sendEnquiry({ ...f, startedAt });
          if ("error" in res) setError(res.error);
          else setDone(true);
        });
      }}
    >
      <Input placeholder="Your name" value={f.name} onChange={set("name")} required maxLength={80} aria-label="Your name" />
      <Input placeholder="Shop name" value={f.shopName} onChange={set("shopName")} required maxLength={100} aria-label="Shop name" />
      <Input placeholder="Mobile number" inputMode="tel" value={f.phone} onChange={set("phone")} required maxLength={20} aria-label="Mobile number" />
      <Input placeholder="City" value={f.city} onChange={set("city")} maxLength={60} aria-label="City" />
      <select className={`${selectClass} sm:col-span-2`} value={f.plan} onChange={set("plan")} aria-label="Plan">
        <option value="">Not sure yet</option>
        {PLANS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} plan
          </option>
        ))}
      </select>
      <Textarea placeholder="Anything we should know? (optional)" value={f.message} onChange={set("message")} rows={3} maxLength={600} className="sm:col-span-2" aria-label="Message" />
      {/* Hidden from people; bots fill it in. */}
      <input type="text" name="website" value={f.website} onChange={set("website")} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {error && <p className="text-sm text-destructive sm:col-span-2">{error}</p>}
      <button
        type="submit"
        disabled={pending}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all hover:bg-primary/90 active:scale-[0.98] disabled:opacity-60 sm:col-span-2"
      >
        {pending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />} Book my free demo
      </button>
      <p className="text-center text-xs text-muted-foreground sm:col-span-2">We only use your number to call you about the demo.</p>
    </form>
  );
}
