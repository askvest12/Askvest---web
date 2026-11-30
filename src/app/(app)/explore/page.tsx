import type { Metadata } from "next";
import { ExploreScreen } from "@/components/app/explore-screen";

export const metadata: Metadata = { title: "Explore" };

export default function Page() {
  return <ExploreScreen />;
}
