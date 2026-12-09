import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookImage,
  Camera,
  Coins,
  Gem,
  Languages,
  MessageCircle,
  Package,
  ReceiptIndianRupee,
  ScanBarcode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import { EnquiryForm } from "@/components/landing/enquiry-form";
import { Pricing } from "@/components/landing/pricing";
import { Reveal } from "@/components/landing/reveal";
import { FAQ, PLANS, PRODUCT } from "@/lib/site-config";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `${PRODUCT.name} · ${PRODUCT.tagline}`,
  description: PRODUCT.description,
};

const FEATURES = [
  { icon: ReceiptIndianRupee, title: "GST billing in seconds", text: "Scan a tag, the rate fills itself. CGST/SGST or IGST, HUID, amount in words, A4 or 80 mm receipt." },
  { icon: Coins, title: "Old gold exchange", text: "Weight, purity and less % at your buying rate, taken off the bill automatically." },
  { icon: ScanBarcode, title: "Barcode stock", text: "Print 50×25 mm tags and scan them with the phone camera. Gross, stone and net weight." },
  { icon: Users, title: "Customers & dues", text: "Purchase history, balance due, birthday wishes and WhatsApp reminders." },
  { icon: Camera, title: "Photo studio", text: "Remove backgrounds on the phone, add velvet or marble backdrops and your logo." },
  { icon: BookImage, title: "WhatsApp catalogues", text: "Share a link of your designs with today's prices. Sold pieces disappear by themselves." },
  { icon: BarChart3, title: "Reports for your CA", text: "Sales register, GST summary, stock value, profit and cash book, all in Excel." },
  { icon: ShieldCheck, title: "Staff with limits", text: "Staff bill and add stock; only you see profit, change rates or cancel bills." },
];

const SPECIAL = ["Making per gram, % or fixed", "Own purities like 60% gold", "Silver priced per kg", "Daily rates with 22K/18K auto-fill", "Estimates → tax invoice", "English & हिंदी"];

export default async function Landing({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);
  const { plan } = await searchParams;
  const initialPlan = PLANS.some((p) => p.id === plan) ? plan! : "";

  return (
    <div className="min-h-dvh scroll-smooth bg-background text-foreground">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#2a0c12]/90 text-white backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span className="flex size-9 items-center justify-center rounded-xl bg-gold/20">
              <Gem className="size-5 text-gold" />
            </span>
            {PRODUCT.name}
          </Link>
          <nav className="ml-auto hidden items-center gap-6 text-sm text-white/75 md:flex">
            <a href="#features" className="hover:text-white">Features</a>
            <a href="#pricing" className="hover:text-white">Pricing</a>
            <a href="#faq" className="hover:text-white">FAQ</a>
          </nav>
          <Link
            href={loggedIn ? "/dashboard" : "/login"}
            className="ml-auto flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-semibold ring-1 ring-white/20 transition hover:bg-white/20 md:ml-4"
          >
            {loggedIn ? "Open app" : "Log in"} <ArrowRight className="size-4" />
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top_left,#8a2533_0%,#4a1119_45%,#1f070c_100%)] text-white">
        <div className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-gold/20 blur-3xl motion-safe:animate-pulse" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 size-72 rounded-full bg-[#e8b84a]/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 md:grid-cols-[1.1fr_0.9fr] md:py-24">
          <div className="flex flex-col gap-6">
            <span className="w-fit animate-in rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-gold ring-1 ring-gold/30 duration-700 fade-in slide-in-from-bottom-2">
              Made for Indian jewellery shops
            </span>
            <h1 className="animate-in text-4xl font-extrabold leading-[1.1] tracking-tight delay-100 duration-700 fill-mode-both fade-in slide-in-from-bottom-4 md:text-6xl">
              Run your jewellery shop <span className="bg-gradient-to-r from-[#f6d77a] to-[#d4a017] bg-clip-text text-transparent">from your phone</span>
            </h1>
            <p className="max-w-xl animate-in text-lg text-white/75 delay-200 duration-700 fill-mode-both fade-in slide-in-from-bottom-4">{PRODUCT.description}</p>
            <div className="flex animate-in flex-wrap gap-3 delay-300 duration-700 fill-mode-both fade-in slide-in-from-bottom-4">
              <a href="#enquiry" className="flex h-12 items-center gap-2 rounded-xl bg-gold px-6 font-bold text-[#3b2a0c] shadow-lg shadow-black/30 transition hover:brightness-105 active:scale-[0.98]">
                Book a free demo <ArrowRight className="size-5" />
              </a>
              <a href="#pricing" className="flex h-12 items-center rounded-xl px-6 font-semibold ring-1 ring-white/30 transition hover:bg-white/10">
                See pricing
              </a>
            </div>
            <ul className="flex animate-in flex-wrap gap-x-5 gap-y-2 text-sm text-white/70 delay-500 duration-700 fill-mode-both fade-in">
              {[
                [Smartphone, "Works on any phone"],
                [ShieldCheck, "GST ready"],
                [Languages, "English & हिंदी"],
              ].map(([Icon, t]) => {
                const I = Icon as typeof Smartphone;
                return (
                  <li key={t as string} className="flex items-center gap-1.5">
                    <I className="size-4 text-gold" /> {t as string}
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Phone mock-up of the billing screen (illustration) */}
          <div className="relative mx-auto w-full max-w-[320px] animate-in delay-300 duration-1000 fill-mode-both fade-in zoom-in-95">
            <div className="rounded-[2.5rem] bg-[#120407] p-3 shadow-2xl shadow-black/60 ring-1 ring-white/10">
              <div className="overflow-hidden rounded-[2rem] bg-[#faf7f2] text-[#2a1f19]">
                <div className="flex items-center gap-2 bg-[#4a1119] px-4 py-3 text-white">
                  <Gem className="size-4 text-gold" />
                  <span className="text-sm font-semibold">New bill</span>
                </div>
                <div className="flex flex-col gap-2.5 p-4 text-xs">
                  <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-black/5">
                    <p className="font-semibold">T00042 · Ring – Floral</p>
                    <p className="text-[#7a6a5d]">Gold 22K · Net 5.000 g · HUID ✓</p>
                    <div className="mt-2 flex justify-between font-semibold">
                      <span className="text-[#7a6a5d]">Line total</span>
                      <span>₹37,500</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white p-3 shadow-sm ring-1 ring-black/5">
                    <p className="font-semibold">Old gold · 22K</p>
                    <p className="text-[#7a6a5d]">2.000 g less 10% @ ₹6,500/g</p>
                    <p className="mt-1 text-right font-semibold">− ₹11,700</p>
                  </div>
                  <div className="flex flex-col gap-1 rounded-xl bg-white p-3 shadow-sm ring-1 ring-black/5">
                    {[
                      ["Taxable value", "₹37,000"],
                      ["CGST 1.5%", "₹555"],
                      ["SGST 1.5%", "₹555"],
                    ].map(([a, b]) => (
                      <div key={a} className="flex justify-between">
                        <span className="text-[#7a6a5d]">{a}</span>
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-[#fcf1d4] px-3 py-2.5">
                    <span className="font-semibold">Customer pays</span>
                    <span className="text-lg font-extrabold text-[#7a1f2b]">₹26,410</span>
                  </div>
                  <div className="flex h-10 items-center justify-center rounded-xl bg-[#7a1f2b] font-semibold text-white">Save bill</div>
                </div>
              </div>
            </div>
            <div className="absolute -top-5 -left-10 hidden rounded-2xl bg-white px-3 py-2 text-xs text-[#2a1f19] shadow-xl motion-safe:animate-[float_5s_ease-in-out_infinite] sm:block">
              <p className="text-[#7a6a5d]">Gold 22K today</p>
              <p className="text-sm font-bold">₹12,183/g</p>
            </div>
            <div className="absolute -right-8 -bottom-5 hidden items-center gap-2 rounded-2xl bg-white px-3 py-2 text-xs text-[#2a1f19] shadow-xl motion-safe:animate-[float_6s_ease-in-out_1s_infinite] sm:flex">
              <MessageCircle className="size-4 text-[#1f8f4e]" /> Catalogue shared
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">Everything at the counter</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">One app instead of registers, calculators and Excel</h2>
        </Reveal>
        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 4) * 80}>
              <div className="group h-full rounded-3xl border bg-card p-5 transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-xl">
                <span className="flex size-11 items-center justify-center rounded-2xl bg-gold-soft transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                  <f.icon className="size-5 text-primary" />
                </span>
                <h3 className="mt-4 font-bold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <Reveal className="mt-10">
          <div className="flex flex-wrap justify-center gap-2">
            {SPECIAL.map((s) => (
              <span key={s} className="rounded-full border bg-card px-4 py-2 text-sm font-medium">
                <Sparkles className="mr-1.5 inline size-3.5 text-gold" />
                {s}
              </span>
            ))}
          </div>
        </Reveal>
      </section>

      {/* How it works */}
      <section className="bg-[#f4ece0]">
        <div className="mx-auto max-w-6xl px-4 py-20">
          <Reveal className="text-center">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Start in one day</h2>
          </Reveal>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {[
              [Package, "1. We set it up", "Your shop name, logo, GSTIN and today's rates. We help you load your stock."],
              [ScanBarcode, "2. Tag your pieces", "Print barcode tags. Take photos with the phone and make them look professional."],
              [ReceiptIndianRupee, "3. Start billing", "Scan, bill, share on WhatsApp. Reports are ready for your CA every month."],
            ].map(([Icon, title, text], i) => {
              const I = Icon as typeof Package;
              return (
                <Reveal key={title as string} delay={i * 120}>
                  <div className="flex h-full flex-col items-center gap-3 rounded-3xl bg-white p-6 text-center shadow-sm">
                    <span className="flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/20">
                      <I className="size-6" />
                    </span>
                    <h3 className="text-lg font-bold">{title as string}</h3>
                    <p className="text-sm text-muted-foreground">{text as string}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-sm font-semibold tracking-wide text-primary uppercase">Simple pricing</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight md:text-4xl">Less than one making charge a month</h2>
          <p className="mt-3 text-muted-foreground">Every plan includes free setup help and updates.</p>
        </Reveal>
        <Reveal>
          <Pricing />
        </Reveal>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-20 bg-[#f4ece0]">
        <div className="mx-auto max-w-3xl px-4 py-20">
          <Reveal className="mb-8 text-center">
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">Questions shop owners ask</h2>
          </Reveal>
          <div className="flex flex-col gap-3">
            {FAQ.map((f, i) => (
              <Reveal key={f.q} delay={i * 50}>
                <details className="group rounded-2xl bg-white p-5 shadow-sm open:shadow-md">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                    {f.q}
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gold-soft text-primary transition-transform duration-300 group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm text-muted-foreground">{f.a}</p>
                </details>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Enquiry */}
      <section id="enquiry" className="scroll-mt-20 bg-[radial-gradient(ellipse_at_bottom_right,#8a2533_0%,#2a0c12_70%)] text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 md:grid-cols-2">
          <Reveal>
            <h2 className="text-3xl font-extrabold tracking-tight md:text-4xl">See it with your own stock</h2>
            <p className="mt-4 text-lg text-white/75">
              Book a free 20-minute demo. We will show you billing, old gold and catalogues on your phone, in English or Hindi.
            </p>
            <ul className="mt-6 flex flex-col gap-2 text-white/80">
              {["No payment needed for the demo", "We help you set up your shop", "Your data stays yours: download a backup any time"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <ShieldCheck className="size-5 text-gold" /> {t}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal delay={150}>
            <div className="rounded-3xl bg-card p-6 text-card-foreground shadow-2xl">
              <EnquiryForm initialPlan={initialPlan} />
            </div>
          </Reveal>
        </div>
      </section>

      <footer className="bg-[#1f070c] text-white/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-8 text-sm">
          <span className="flex items-center gap-2">
            <Gem className="size-4 text-gold" /> {PRODUCT.name}
          </span>
          <span>© {new Date().getFullYear()} · Made in India for Indian jewellers</span>
          <Link href="/login" className="hover:text-white">
            Shop login
          </Link>
        </div>
      </footer>
    </div>
  );
}
