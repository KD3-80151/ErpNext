// Amount in words, Indian style (thousand, lakh, crore), as printed on invoices.

const ONES = [
  "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten",
  "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function upTo99(n: number): string {
  if (n < 20) return ONES[n];
  const t = TENS[Math.floor(n / 10)];
  return n % 10 ? `${t}-${ONES[n % 10]}` : t;
}

function upTo999(n: number): string {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", rest ? upTo99(rest) : ""].filter(Boolean).join(" ");
}

/** Whole number in Indian words: 125000 → "One Lakh Twenty-Five Thousand". */
export function numberToIndianWords(n: number): string {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError("Must be a whole number of 0 or more");
  if (n === 0) return "Zero";
  const crore = Math.floor(n / 1_00_00_000);
  const lakh = Math.floor((n % 1_00_00_000) / 1_00_000);
  const thousand = Math.floor((n % 1_00_000) / 1000);
  const rest = n % 1000;
  return [
    crore ? `${numberToIndianWords(crore)} Crore` : "",
    lakh ? `${upTo99(lakh)} Lakh` : "",
    thousand ? `${upTo99(thousand)} Thousand` : "",
    rest ? upTo999(rest) : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** 3811050 paise → "Rupees Thirty-Eight Thousand One Hundred Ten and Fifty Paise Only". */
export function amountInWords(paise: number): string {
  if (!Number.isSafeInteger(paise) || paise < 0) throw new RangeError("Amount must be 0 or more");
  const rupees = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${numberToIndianWords(rupees)}${p ? ` and ${upTo99(p)} Paise` : ""} Only`;
}
