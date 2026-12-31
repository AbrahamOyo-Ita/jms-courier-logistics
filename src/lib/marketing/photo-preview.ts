import { PHOTO_PREVIEWS } from "./photo-previews";

/** `next/image` props that show a blurred preview until the photograph arrives. */
export function photoPreview(src: string) {
  const blurDataURL = PHOTO_PREVIEWS[src];
  return blurDataURL ? ({ placeholder: "blur", blurDataURL } as const) : {};
}
