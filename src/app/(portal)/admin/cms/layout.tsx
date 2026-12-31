import { CmsTabs } from "@/components/admin/cms/cms-tabs";

/** Website content: one header and its tabs. Each page checks access itself. */
export default function ContentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
      <header className="flex flex-col gap-5 rounded-[28px] bg-navy-900 p-6 text-white sm:p-7">
        <div>
          <h2 className="font-display text-3xl font-bold tracking-[-0.02em]">Website content</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-100/80">
            Change what visitors read and see. A change is on the site as soon as you publish it, and the audit log
            records who made it.
          </p>
        </div>
        <CmsTabs />
      </header>
      {children}
    </div>
  );
}
