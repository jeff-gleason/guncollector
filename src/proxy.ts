import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // The cron route checks its own secret, so it skips the session check.
  matcher: ["/((?!api/cron/|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
