// Everything the public website says, in one place. Change names, prices and answers here.

export const PRODUCT = {
  name: "Jewellery ERP",
  tagline: "Billing, stock and catalogues for Indian jewellery shops",
  description:
    "GST billing with old gold exchange, barcode stock, customer dues, photo studio and WhatsApp catalogues, in one app that runs on your phone and computer.",
};

/**
 * SAMPLE PRICES: change these to your real prices before sharing the website.
 * Amounts in rupees. Yearly = price per month when paid yearly.
 */
export const PLANS = [
  {
    id: "starter",
    name: "Starter",
    monthly: 499,
    yearly: 399,
    tagline: "For a small counter",
    features: ["GST bills & estimates", "Old gold exchange", "Stock with barcode tags", "Customers & dues", "2 staff logins"],
    highlight: false,
  },
  {
    id: "pro",
    name: "Pro",
    monthly: 999,
    yearly: 799,
    tagline: "Most shops choose this",
    features: [
      "Everything in Starter",
      "Photo studio: background removal",
      "WhatsApp catalogues with prices",
      "Reports: GST, profit, cash book, Excel",
      "5 staff logins",
    ],
    highlight: true,
  },
  {
    id: "premium",
    name: "Premium",
    monthly: 1999,
    yearly: 1599,
    tagline: "For busy and multi-counter shops",
    features: ["Everything in Pro", "AI model photos", "Unlimited staff logins", "Priority WhatsApp support", "Help setting up your stock"],
    highlight: false,
  },
] as const;

export const PRICE_NOTE = "Prices exclude 18% GST. One-time setup help is free. Cancel any time.";

export const FAQ = [
  {
    q: "Do I need a computer?",
    a: "No. It works on any phone, tablet or computer with internet, and can be installed on the phone like an app. A computer helps for printing A4 bills.",
  },
  {
    q: "Does it follow GST rules for jewellery?",
    a: "Yes: 3% GST split into CGST and SGST (or IGST for another state), HSN 7113, HUID on every line, amount in words, and a monthly GST summary for your CA.",
  },
  {
    q: "How is old gold handled?",
    a: "Enter weight, purity and melting loss (less %); the app values it at your buying rate and takes it off the bill after GST.",
  },
  {
    q: "Can my staff use it?",
    a: "Yes. Each person gets their own login. Staff can bill and add stock, but cannot see profit, change rates or cancel bills. Every action is recorded.",
  },
  {
    q: "Is my data safe?",
    a: "Your shop's data is kept separate from every other shop, on secure servers. You can download a full backup any time.",
  },
  {
    q: "Is it available in Hindi?",
    a: "Yes, the main screens switch between English and Hindi with one tap.",
  },
];
