import { Briefcase, CreditCard, Landmark, MapPinned, Package, UserRound, Bike, type LucideIcon } from "lucide-react";

import type { HelpCategorySlug } from "@/lib/help/types";

export const HELP_CATEGORY_ICONS: Record<HelpCategorySlug, LucideIcon> = {
  shipping: Package,
  tracking: MapPinned,
  payments: CreditCard,
  customs: Landmark,
  business: Briefcase,
  "riders-and-partners": Bike,
  account: UserRound,
};
