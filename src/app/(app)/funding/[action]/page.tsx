import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ScreenHeader } from "@/components/app/ui";

// Funding pages that aren't designed yet. Deposit and Withdraw have their own routes.
const ACTIONS: Record<string, { title: string; note: string }> = {
  credit: { title: "Credit", note: "Credit options are coming soon." },
  "bank-accounts": { title: "Add bank account", note: "Adding a bank account is coming soon. It needs a design for the bank details form and PIN confirmation." },
};

export function generateStaticParams() {
  return Object.keys(ACTIONS).map((action) => ({ action }));
}

export async function generateMetadata({ params }: PageProps<"/funding/[action]">): Promise<Metadata> {
  const { action } = await params;
  return { title: ACTIONS[action]?.title ?? "Funding" };
}

export default async function Page({ params }: PageProps<"/funding/[action]">) {
  const { action } = await params;
  const a = ACTIONS[action];
  if (!a) notFound();
  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <ScreenHeader title={a.title} />
      <p className="mt-6 text-[15px] font-medium text-ink-muted">{a.note}</p>
    </main>
  );
}
