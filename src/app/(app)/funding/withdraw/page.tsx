import type { Metadata } from "next";
import { WithdrawScreen } from "@/components/app/withdraw-screen";

export const metadata: Metadata = { title: "Withdraw" };

export default function Page() {
  return <WithdrawScreen />;
}
