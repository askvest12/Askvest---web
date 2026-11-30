import type { Metadata } from "next";
import { GiftScreen } from "@/components/app/gift-screen";

export const metadata: Metadata = { title: "Send a gift" };

export default function Page() {
  return <GiftScreen />;
}
