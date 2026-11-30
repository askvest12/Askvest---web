import { useMocks } from "@/lib/api/server";
import { getAccessToken } from "@/lib/api/session";
import { unauthenticated } from "@/lib/api/book";
import { notifications } from "@/lib/api/sample-data";

/**
 * Notifications. The backend has no notifications endpoint yet, so with the
 * real API this returns an empty list (the screen shows its empty state).
 * Mock mode returns the Figma sample list.
 */
export async function GET() {
  if (!(await getAccessToken())) return unauthenticated();
  if (useMocks) return Response.json({ data: notifications() });
  return Response.json({ data: { sample: false, items: [] } });
}
