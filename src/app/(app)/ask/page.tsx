import type { Metadata } from "next";
import { AskScreen } from "@/components/app/ask-screen";

export const metadata: Metadata = { title: "Ask AI" };

export default function Page() {
  return <AskScreen />;
}
