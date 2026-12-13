import { EmptyState } from "@/components/ui/empty-state";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-svh place-items-center bg-slate-50 p-3">
      <EmptyState variant="404" size={320} className="w-full max-w-2xl rounded-4xl border-transparent bg-card px-6 py-10 shadow-soft" />
    </main>
  );
}
