import { Panel } from "@/components/biz/biz-shell";

/** Dev preview without a database: say so instead of showing invented rows (A5 rule 12). */
export function PreviewNote() {
  return (
    <Panel>
      <p className="text-sm text-muted-foreground">
        Preview mode: connect Supabase and sign in as JMS staff to see live transport data here.
      </p>
    </Panel>
  );
}
