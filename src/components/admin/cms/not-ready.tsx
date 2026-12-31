/** Shown when content can be read but not saved: a preview, or a database without the content tables. */
export function NotReady({ signedIn }: { signedIn: boolean }) {
  return (
    <p className="rounded-2xl border border-gold-500/40 bg-gold-100 px-5 py-4 text-sm text-navy-950">
      {signedIn
        ? "You can look, but not publish yet: the website content update has not been applied to the database."
        : "This is a preview. Sign in with a super admin or country admin account to publish changes."}
    </p>
  );
}
