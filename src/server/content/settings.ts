import "server-only";

import { cache } from "react";
import { unstable_cache } from "next/cache";

import {
  DEFAULT_CONTACT,
  DEFAULT_SEARCH,
  SETTING_SCHEMAS,
  type SettingKey,
  type SiteContact,
} from "@/lib/cms/settings";
import { settingTag } from "@/lib/cms/page-keys";
import { DEFAULT_PRICE_EXAMPLES } from "@/lib/pricing/examples";
import { socialLinks, type SocialLink } from "@/lib/marketing/site-map";
import { publicDb } from "./public-db";

/** Site-wide settings from the dashboard, or what the site was built with until staff save their own. */

const load = (key: SettingKey) =>
  unstable_cache(
    async (): Promise<unknown> => {
      const db = publicDb();
      if (!db) return null;
      const { data, error } = await db.from("site_settings").select("value").eq("key", key).maybeSingle();
      if (error) throw new Error(error.message);
      return data?.value ?? null;
    },
    ["site-setting", key],
    { tags: [settingTag(key)], revalidate: 300 },
  )();

async function read<T>(key: SettingKey, fallback: T): Promise<T> {
  try {
    const value = await load(key);
    if (value === null) return fallback;
    const parsed = SETTING_SCHEMAS[key].safeParse(value);
    return parsed.success ? (parsed.data as T) : fallback;
  } catch (err) {
    console.error(JSON.stringify({ level: "error", msg: "site_setting_unreachable", key, err: String(err) }));
    return fallback;
  }
}

export const getContact = cache((): Promise<SiteContact> => read("contact", DEFAULT_CONTACT));
export const getPriceExamples = cache(() => read("price_examples", DEFAULT_PRICE_EXAMPLES));
export const getSearchSettings = cache(() => read("search", DEFAULT_SEARCH));

/** Social profiles saved in the dashboard, added to the ones set when the site was deployed. */
export async function getSocialLinks(): Promise<SocialLink[]> {
  const { socials } = await getContact();
  return socialLinks({
    NEXT_PUBLIC_SOCIAL_FACEBOOK: socials.facebook || process.env.NEXT_PUBLIC_SOCIAL_FACEBOOK,
    NEXT_PUBLIC_SOCIAL_X: socials.x || process.env.NEXT_PUBLIC_SOCIAL_X,
    NEXT_PUBLIC_SOCIAL_LINKEDIN: socials.linkedin || process.env.NEXT_PUBLIC_SOCIAL_LINKEDIN,
    NEXT_PUBLIC_SOCIAL_INSTAGRAM: socials.instagram || process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM,
  });
}
