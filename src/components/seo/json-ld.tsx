import { serializeJsonLd } from "@/lib/seo/json-ld";

export function JsonLd({ data }: { data: Record<string, unknown> | Record<string, unknown>[] }) {
  // Our own structured data, escaped by serializeJsonLd.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />;
}
