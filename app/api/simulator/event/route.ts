// auth: public — Sparring Simulator の計測イベント（rate-limited 60/10min, zod で検証）
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logger } from "@/lib/logger";
import { createRateLimiter } from "@/lib/rateLimit";
import { SimEventBodySchema } from "@/lib/simulator/events";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// 1 人が局面を続けて解いても足りる上限。これを超えるのは機械的な送信とみなす。
const EVENTS_PER_WINDOW = 60;
const WINDOW_MS = 10 * 60 * 1000;
const eventLimiter = createRateLimiter({ windowMs: WINDOW_MS, max: EVENTS_PER_WINDOW });

/**
 * POST /api/simulator/event
 * Body: { type, anonId, scenarioId?, ref? }
 *
 * 計測は本体の動作に影響させない。保存に失敗しても 204 を返し、ログだけ残す。
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!eventLimiter.check(ip)) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  let rawBody: unknown;
  try { rawBody = await req.json(); } catch { /* silent: ok — malformed body → empty for validation */ rawBody = {}; }
  const parsed = SimEventBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event" }, { status: 400 });
  }
  const { type, anonId, scenarioId, ref } = parsed.data;

  // ログイン中なら user_id を残す（身内の試用を集計から外すため）。未ログインは null。
  let userId: string | null = null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.getUser();
    // 未ログインは error になるのが正常なので、ログには残さない
    if (!error) userId = data.user?.id ?? null;
  } catch { /* silent: ok — guest */ }

  try {
    const admin = createAdminClient();
    const { error } = await admin.from("simulator_events").insert({
      event_type: type,
      anon_id: anonId,
      scenario_id: scenarioId ?? null,
      ref: ref ?? null,
      user_id: userId,
    });
    if (error) logger.warn("simulator.event_insert_failed", { type, code: error.code });
  } catch (err) {
    logger.error("simulator.event_error", { type }, err as Error);
  }

  return new NextResponse(null, { status: 204 });
}
