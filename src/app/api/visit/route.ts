import type { NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionValue } from "@/lib/auth";
import { recordVisit } from "@/lib/stats";

const done = () => new Response(null, { status: 204 });

export async function POST(request: NextRequest) {
  // Test deployments share the live database; only the real shop is counted.
  if (process.env.VERCEL_ENV === "preview") return done();
  const origin = request.headers.get("origin");
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get("host")) return done();
  // The owner's own visits don't count while signed in to the admin.
  if (await verifySessionValue(request.cookies.get(SESSION_COOKIE)?.value)) return done();

  const body = await request.text();
  if (body.length > 2000) return done();
  try {
    const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";
    await recordVisit(JSON.parse(body), address, request.headers.get("user-agent") ?? "");
  } catch (error) {
    if (error instanceof SyntaxError) return done();
    // The page ignores the answer, so a failure here never gets in a visitor's way.
    console.error("visit not counted", error);
    return new Response(null, { status: 500 });
  }
  return done();
}
