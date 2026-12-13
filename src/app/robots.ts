import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/config/brand";

export default function robots(): MetadataRoute.Robots {
  const production = process.env.VERCEL_ENV
    ? process.env.VERCEL_ENV === "production"
    : process.env.NODE_ENV === "production";
  return {
    rules: production
      ? [
          {
            userAgent: "*",
            allow: "/",
            disallow: ["/app/", "/biz/", "/rider/", "/partner/", "/admin/", "/api/", "/dev/", "/~offline"],
          },
        ]
      : [{ userAgent: "*", disallow: "/" }],
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
