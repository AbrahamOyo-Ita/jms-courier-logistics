/**
 * iOS `apple-touch-startup-image` entries. iOS only shows a splash image whose media
 * query matches the device exactly (CSS size × pixel ratio, portrait).
 * Keep in sync with SPLASH in scripts/generate-pwa-assets.mjs.
 */

type SplashDevice = { width: number; height: number; ratio: 2 | 3; devices: string };

export const SPLASH_DEVICES: SplashDevice[] = [
  { width: 440, height: 956, ratio: 3, devices: "iPhone 16 Pro Max" },
  { width: 402, height: 874, ratio: 3, devices: "iPhone 16 Pro" },
  { width: 430, height: 932, ratio: 3, devices: "iPhone 16 Plus, 15 Pro Max, 15 Plus, 14 Pro Max" },
  { width: 393, height: 852, ratio: 3, devices: "iPhone 16, 15 Pro, 15, 14 Pro" },
  { width: 428, height: 926, ratio: 3, devices: "iPhone 14 Plus, 13 Pro Max, 12 Pro Max" },
  { width: 390, height: 844, ratio: 3, devices: "iPhone 14, 13, 13 Pro, 12, 12 Pro" },
  { width: 375, height: 812, ratio: 3, devices: "iPhone 13 mini, 12 mini, 11 Pro, XS, X" },
  { width: 414, height: 896, ratio: 3, devices: "iPhone 11 Pro Max, XS Max" },
  { width: 414, height: 896, ratio: 2, devices: "iPhone 11, XR" },
  { width: 414, height: 736, ratio: 3, devices: "iPhone 8 Plus, 7 Plus" },
  { width: 375, height: 667, ratio: 2, devices: "iPhone SE (2nd/3rd gen), 8, 7" },
  { width: 320, height: 568, ratio: 2, devices: "iPhone SE (1st gen)" },
];

export function splashStartupImages() {
  return SPLASH_DEVICES.map((d) => ({
    url: `/icons/splash/apple-splash-${d.width * d.ratio}x${d.height * d.ratio}.png`,
    media: `(device-width: ${d.width}px) and (device-height: ${d.height}px) and (-webkit-device-pixel-ratio: ${d.ratio}) and (orientation: portrait)`,
  }));
}
