/** "+91 98765-43210", "098765 43210" → "9876543210"; null if not a valid Indian mobile. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/** Click-to-chat link; opens WhatsApp with the message filled in. */
export function whatsappLink(phone: string, text?: string): string {
  const base = `https://wa.me/91${phone}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
