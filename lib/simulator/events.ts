import { z } from "zod";

/**
 * Sparring Simulator の計測イベント。
 *
 * Why: Vercel Web Analytics がこのプロジェクトで有効になっておらず、
 * trackEvent() の数は読めない。1 月の判断（有料の案内を見た人数・押した人数）に
 * 使うため、自前のテーブル simulator_events に残す。個人情報は持たない
 * （anon_id はブラウザで作った乱数、user_id はログイン時のみ）。
 */
export const SIM_EVENT_TYPES = [
  "page_view",      // /simulator を開いた
  "scenario_start", // 局面を始めた
  "scenario_end",   // 局面を最後まで解いた
  "offer_view",     // 有料の案内（鍵のかかった局面一覧）が画面に出た
  "unlock_click",   // 「全局面を解く」を押した
  "checkout_start", // Stripe の支払い画面へ送った
] as const;

export type SimEventType = (typeof SIM_EVENT_TYPES)[number];

export const SimEventBodySchema = z.object({
  type: z.enum(SIM_EVENT_TYPES),
  anonId: z.string().uuid(),
  scenarioId: z
    .string()
    .max(64)
    .regex(/^[a-z][a-z0-9_]*$/)
    .optional(),
  // 流入元（例: wiki_sim）。checkout の ref と同じ形に制限する。
  ref: z
    .string()
    .max(50)
    .regex(/^[a-z][a-z0-9_]*$/)
    .optional(),
});

export type SimEventBody = z.infer<typeof SimEventBodySchema>;

/** URL の ?ref= を受け取れる形に整える。合わなければ undefined。 */
export function sanitizeRef(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.toLowerCase();
  return /^[a-z][a-z0-9_]{0,49}$/.test(v) ? v : undefined;
}
