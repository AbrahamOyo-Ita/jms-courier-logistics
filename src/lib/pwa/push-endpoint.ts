/**
 * Browsers create push endpoints at their own vendor's service. The server later posts to
 * the stored address, so anything else is refused (it would let a user aim our server at
 * a host of their choice).
 */
const HOSTS = [
  "fcm.googleapis.com", // Chrome, Edge on Android, Opera, Samsung Internet
  "android.googleapis.com",
  "push.services.mozilla.com", // Firefox
  "push.apple.com", // Safari and iOS Home Screen apps
  "notify.windows.com", // Edge on Windows
];

export function isPushEndpoint(raw: string): boolean {
  try {
    const url = new URL(raw);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  } catch {
    return false;
  }
}
