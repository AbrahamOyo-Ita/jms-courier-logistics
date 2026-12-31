import { brand, isPlaceholder } from "@/lib/config/brand";

/** wa.me link for the configured WhatsApp number, or null while it is a placeholder. */
export function whatsappUrl(text?: string, number: string = brand.contact.whatsapp): string | null {
  if (!number || isPlaceholder(number)) return null;
  const digits = number.replace(/\D/g, "");
  if (digits.length < 8) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
