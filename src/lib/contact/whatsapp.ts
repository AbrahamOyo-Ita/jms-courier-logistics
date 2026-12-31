import { brand, isPlaceholder } from "@/lib/config/brand";

/** wa.me deep link with a prefilled message, or null while the number is a placeholder. */
export function whatsappHref(text?: string, number: string = brand.contact.whatsapp): string | null {
  if (!number || isPlaceholder(number)) return null;
  const digits = number.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
