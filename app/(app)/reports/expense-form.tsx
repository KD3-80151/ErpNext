"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PAYMENT_MODES } from "@/lib/billing-config";
import { selectClass } from "@/lib/stock-config";
import { addExpense, deleteExpense } from "./actions";

export function ExpenseForm({ categories, today }: { categories: readonly string[]; today: string }) {
  const router = useRouter();
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<string>(categories[0]);
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "card" | "bank">("cash");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[150px_1fr_130px_120px]">
        <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} aria-label="Expense date" />
        <select className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Expense category">
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Input inputMode="decimal" placeholder="Amount ₹" value={amount} onChange={(e) => setAmount(e.target.value)} aria-label="Expense amount" className="num" />
        <select className={selectClass} value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label="Paid by">
          {PAYMENT_MODES.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex gap-2">
        <Input placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} aria-label="Expense note" />
        <Button
          disabled={pending || !amount.trim()}
          onClick={() =>
            start(async () => {
              setError(null);
              const res = await addExpense({ date, category: category as never, amount, mode, note });
              if ("error" in res) setError(res.error);
              else {
                toast.success("Expense added");
                setAmount("");
                setNote("");
                router.refresh();
              }
            })
          }
        >
          <Plus /> Add expense
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

export function DeleteExpenseButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-label="Delete expense"
      disabled={pending}
      className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      onClick={() => {
        if (!confirm("Delete this expense?")) return;
        start(async () => {
          const res = await deleteExpense(id);
          if ("error" in res) toast.error(res.error);
          else router.refresh();
        });
      }}
    >
      <Trash2 className="size-4" />
    </button>
  );
}
