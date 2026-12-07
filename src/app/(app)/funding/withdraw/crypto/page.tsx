import type { Metadata } from "next";
import { CryptoWithdrawScreen } from "@/components/app/crypto-withdraw-screen";

export const metadata: Metadata = { title: "Withdraw crypto" };

export default function Page() {
  return <CryptoWithdrawScreen />;
}
