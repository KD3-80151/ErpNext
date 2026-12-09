"use client";

import { createContext, useContext, useTransition } from "react";
import { Languages } from "lucide-react";
import { setLanguage } from "@/app/language-action";
import { translate, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LangContext = createContext<Lang>("en");

export function LanguageProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>;
}

export function useLang() {
  return useContext(LangContext);
}

/** const t = useT(); t("Save bill") */
export function useT() {
  const lang = useContext(LangContext);
  return (text: string) => translate(lang, text);
}

/** Switches the labels between English and Hindi (saved on this device). */
export function LanguageToggle({ className }: { className?: string }) {
  const lang = useLang();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await setLanguage(lang === "hi" ? "en" : "hi");
          // A full reload makes every part of the screen (menu, page, forms) pick up the new labels.
          window.location.reload();
        })
      }
      className={cn("flex h-10 w-full items-center gap-3 rounded-xl px-3 text-sm", className)}
      aria-label={lang === "hi" ? "Switch to English" : "हिंदी में बदलें"}
    >
      <Languages className="size-[18px]" />
      {lang === "hi" ? "English" : "हिंदी"}
    </button>
  );
}
