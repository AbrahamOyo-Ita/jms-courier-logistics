import { NotReady } from "@/components/admin/cms/not-ready";
import { ContactForm } from "@/components/admin/cms/setting-form";
import { DEFAULT_CONTACT } from "@/lib/cms/settings";
import { requireStaffPage } from "@/lib/security/server/staff-guard";
import { savedSetting } from "@/server/content/admin-texts";

export const metadata = { title: "Contact details" };

export default async function Page() {
  const session = await requireStaffPage(["super_admin", "country_admin"]);
  const saved = await savedSetting("contact");
  return (
    <>
      {saved === null && <NotReady signedIn={session.kind === "user"} />}
      <ContactForm value={saved ?? DEFAULT_CONTACT} canSave={saved !== null && session.kind === "user"} />
    </>
  );
}
