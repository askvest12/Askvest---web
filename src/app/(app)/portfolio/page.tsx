import type { Metadata } from "next";
import { PortfolioScreen } from "@/components/app/portfolio-screen";

export const metadata: Metadata = { title: "Portfolio" };

export default function Page() {
  return <PortfolioScreen />;
}
