import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ScreenHeader } from "@/components/app/ui";

const SECTIONS: Record<string, { title: string; note: string }> = {
  account: { title: "Account details", note: "View and update your account info. Coming soon." },
  verification: { title: "Verification & eligibility", note: "Identity verification is coming soon." },
  notifications: { title: "Notifications", note: "Alert settings are coming soon." },
  security: { title: "Security", note: "Password and device settings are coming soon." },
  preferences: { title: "Preferences & currency", note: "Preference settings are coming soon." },
  help: { title: "Help & support", note: "Support is coming soon." },
  legal: { title: "Terms & Privacy", note: "Our legal documents will be linked here." },
  about: { title: "About AskVest", note: "Think smarter. Invest confidently." },
  settings: { title: "Settings", note: "Settings are coming soon." },
};

export async function generateMetadata({ params }: PageProps<"/profile/[section]">): Promise<Metadata> {
  const { section } = await params;
  return { title: SECTIONS[section]?.title ?? "Profile" };
}

export function generateStaticParams() {
  return Object.keys(SECTIONS).map((section) => ({ section }));
}


export default async function Page({ params }: PageProps<"/profile/[section]">) {
  const { section } = await params;
  const s = SECTIONS[section];
  if (!s) notFound();
  return (
    <main className="flex flex-1 flex-col px-5 pt-4 pb-[calc(100px+env(safe-area-inset-bottom))]">
      <ScreenHeader title={s.title} back="/profile" />
      {section === "security" && (
        <ul className="mt-5 divide-y divide-line rounded-[var(--radius-card)] border border-line bg-white px-4">
          {[
            { href: "/profile/set-pin?next=/profile", title: "Create transaction PIN", note: "6 digits to confirm withdrawals and gifts" },
            { href: "/profile/reset-pin?next=/profile", title: "Reset PIN", note: "Forgot it? Verify by email and set a new one" },
          ].map((l) => (
            <li key={l.href}>
              <Link href={l.href} className="block py-3.5">
                <span className="block text-[15px] font-bold text-navy">{l.title}</span>
                <span className="block text-[12.5px] font-medium text-ink-muted">{l.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-[15px] font-medium text-ink-muted">{s.note}</p>
    </main>
  );
}
