import type { Metadata } from "next";

import { SharedFiles } from "./shared-files";

export const metadata: Metadata = { title: "Shared to JMS", robots: { index: false } };

/** Destination of the manifest share_target (the service worker stashes files first). */
export default async function SharePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <SharedFiles
      title={params.title ?? null}
      text={params.text ?? null}
      url={params.url ?? null}
      fileCount={Number(params.files ?? 0)}
    />
  );
}
