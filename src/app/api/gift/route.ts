import { z } from "zod";
import { useMocks } from "@/lib/api/server";
import { getAccessToken } from "@/lib/api/session";
import { errorResponse, guardJson } from "@/lib/api/route-guard";
import { unauthenticated } from "@/lib/api/book";

// Gifting has a design but no backend endpoint yet. With the real API the
// screen can be filled in, but sending returns `gifting_unavailable`.
// Mock mode sends successfully and returns a sample receipt.

const SAMPLE_CONTACTS = [
  { id: "c1", name: "Tobi Adeyemi", short: "Tobi", handle: "tobi@gmail.com" },
  { id: "c2", name: "Henry Okoro", short: "Henry", handle: "henry@gmail.com" },
  { id: "c3", name: "Chidi Nwosu", short: "Chidi", handle: "chidi@gmail.com" },
  { id: "c4", name: "Winnie Bello", short: "Winnie", handle: "winnie@gmail.com" },
];

const schema = z.object({
  kind: z.enum(["stock", "currency"]),
  instrumentId: z.string().max(64).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).optional(),
  shares: z.number().int().min(1).max(100).optional(),
  amount: z.number().positive().max(10_000).optional(),
  recipient: z.string().trim().min(3).max(120),
  note: z.string().max(120).optional(),
});

export async function GET() {
  if (!(await getAccessToken())) return unauthenticated();
  return Response.json({ data: { available: useMocks, contacts: useMocks ? SAMPLE_CONTACTS : [] } });
}

export async function POST(request: Request) {
  const input = await guardJson(request, schema);
  if (!input.ok) return input.response;
  if (!(await getAccessToken())) return unauthenticated();
  const d = input.data;
  if ((d.kind === "stock" && (!d.instrumentId || !d.shares)) || (d.kind === "currency" && !d.amount)) {
    return errorResponse({ code: "validation", message: "Please complete the gift details." }, 400);
  }
  if (!useMocks) {
    return errorResponse({ code: "gifting_unavailable", message: "Gifting isn't available yet. We'll let you know when it is." }, 501);
  }
  const now = new Date();
  const stamp = now.toISOString().slice(0, 10).replace(/-/g, "");
  return Response.json({
    data: {
      sample: true,
      transactionId: `AV-GFT-${stamp}-${String(Math.floor(Math.random() * 9000) + 1000)}`,
      sentAt: now.toISOString(),
      status: "completed",
    },
  });
}
