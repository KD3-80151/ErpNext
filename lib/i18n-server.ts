import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, translate, type Lang } from "./i18n";

export async function getLang(): Promise<Lang> {
  return (await cookies()).get(LANG_COOKIE)?.value === "hi" ? "hi" : "en";
}

/** t("Dashboard") → "डैशबोर्ड" when the shop uses Hindi labels. */
export async function getT() {
  const lang = await getLang();
  return (text: string) => translate(lang, text);
}
