import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPinFlow } from "@/components/app/reset-pin-flow";

export const metadata: Metadata = { title: "Reset PIN" };

export default function Page() {
  return (
    <Suspense>
      <ResetPinFlow />
    </Suspense>
  );
}
