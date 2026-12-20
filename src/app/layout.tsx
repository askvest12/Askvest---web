import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Providers } from "./providers";
import { useMocks } from "@/lib/api/server";
import "./globals.css";

// Plus Jakarta Sans (SIL Open Font License), self-hosted variable font, weights 200-800.
const jakarta = localFont({
  src: "../fonts/PlusJakartaSans-Variable.woff2",
  variable: "--font-jakarta",
  weight: "200 800",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "AskVest", template: "%s · AskVest" },
  description: "Think smarter. Invest confidently.",
  applicationName: "AskVest",
  // Pre-launch: keep the app out of search results until the real backend is live.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#03193d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full`}>
      <body className="min-h-full bg-surface">
        <Providers>
          {/* App shell: full-width on phones, phone-width column on bigger screens */}
          <div className="mx-auto flex min-h-dvh w-full flex-col bg-white md:max-w-[430px] md:shadow-[0_0_40px_rgba(3,25,61,0.06)]">
            {/* Without BACKEND_API_URL every screen runs on sample data: say so, since nothing real moves. */}
            {useMocks && (
              <aside aria-label="Demo mode" className="bg-navy px-4 py-1.5 pt-[max(6px,env(safe-area-inset-top))] text-center text-[11.5px] font-semibold text-mint">
                Demo mode: sample data, no real money moves
              </aside>
            )}
            {children}
          </div>
        </Providers>
      </body>
    </html>
  );
}
