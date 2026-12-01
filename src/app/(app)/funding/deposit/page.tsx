import type { Metadata } from "next";
import { DepositScreen } from "@/components/app/deposit-screen";

export const metadata: Metadata = { title: "Deposit" };

export default function Page() {
  return <DepositScreen />;
}
