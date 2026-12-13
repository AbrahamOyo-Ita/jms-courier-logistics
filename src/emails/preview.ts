import "server-only";

import { getEmailTemplateOrThrow } from "./registry";
import type { EmailProps, EmailTheme } from "./types";

function localUrl(origin: string, path: string) {
  return new URL(path, origin).toString();
}

/** Preview-only data is clearly labeled and never used by the live send function. */
export async function renderEmailPreview(id: string, theme: EmailTheme, requestOrigin: string) {
  const origin = new URL(requestOrigin).origin;
  const template = getEmailTemplateOrThrow(id);
  const photo = localUrl(origin, "/images/hero/Blue%20and%20Gold%20Courier%20at%20Golden%20Hour.png");
  const props: EmailProps = {
    ...template.sampleProps,
    siteOrigin: origin,
    previewTheme: theme,
    actionUrl: localUrl(origin, "/track/JMS-NG-GH-000125"),
    preferenceUrl: localUrl(origin, "/app/settings/notifications"),
    unsubscribeUrl: localUrl(origin, "/dev/emails"),
    bannerImageUrl: photo,
    proofImageUrl: photo,
    proofImageAlt: "Sample preview image; not a real delivery record",
    qrCodeUrl: localUrl(origin, "/email/sample-dropoff-pass.png"),
    labelPdfUrl: localUrl(origin, "/dev/emails"),
    errorFileUrl: localUrl(origin, "/dev/emails"),
    ratingUrl: localUrl(origin, "/app/shipments/JMS-NG-GH-000125/rate"),
    articles: (template.sampleProps.articles ?? []).map((article) => ({
      ...article,
      url: localUrl(origin, `/dev/emails?article=${encodeURIComponent(article.title)}`),
      imageUrl: photo,
    })),
    photos: [
      { url: photo, alt: "Sample preview photo of a parcel handover; not a real shipment record" },
      { url: photo, alt: "Second sample preview photo; not a real shipment record" },
    ],
  };

  return {
    template,
    props,
    html: await template.renderHtml(props, { siteOrigin: origin, previewTheme: theme }),
  };
}
