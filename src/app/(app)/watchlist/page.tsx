import type { Metadata } from "next";
import { WatchlistScreen } from "@/components/app/watchlist-screen";

export const metadata: Metadata = { title: "Watchlist" };

export default function Page() {
  return <WatchlistScreen />;
}
