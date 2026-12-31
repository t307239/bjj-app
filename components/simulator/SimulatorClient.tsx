"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/lib/i18n";
import { getCookiePreferences } from "@/lib/cookiePreferences";
import { fetchWithTimeout } from "@/lib/fetchWithRetry";
import { clientLogger } from "@/lib/clientLogger";
import {
  SIM_SCENARIOS,
  SIM_TOTAL_SCENARIOS,
  isLocked,
  type SimOption,
  type SimScenario,
} from "@/lib/simulator/scenarios";
import type { SimEventType } from "@/lib/simulator/events";

type Props = {
  isLoggedIn: boolean;
  hasPro: boolean;
  refSource?: string;
  stripePaymentLink: string | null;
  stripeAnnualLink: string | null;
};

const ANON_ID_KEY = "bjj-sim-anon-id";
// checkout の ref（[a-z0-9_]）。支払いが profiles.paid_ref に残り、どこから払ったか分かる。
const CHECKOUT_REF = "simulator";
const CHECKOUT_TIMEOUT_MS = 15_000;

function getAnonId(): string | null {
  try {
    let id = localStorage.getItem(ANON_ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ANON_ID_KEY, id);
    }
    return id;
  } catch { /* silent: ok — no storage → no tracking */
    return null;
  }
}

/** 計測は失敗しても画面に影響させない。分析を断った人には送らない（trackEvent と同じ扱い）。 */
function sendSimEvent(type: SimEventType, refSource?: string, scenarioId?: string): void {
  const prefs = getCookiePreferences();
  if (prefs && !prefs.analytics) return;
  const anonId = getAnonId();
  if (!anonId) return;
  fetch("/api/simulator/event", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, anonId, scenarioId, ref: refSource }),
    keepalive: true,
  }).catch(() => { /* silent: ok — analytics must never break the page */ });
}

type Play = {
  scenario: SimScenario;
  stepId: string;
  chosen: SimOption | null;
};

export default function SimulatorClient({
  isLoggedIn,
  hasPro,
  refSource,
  stripePaymentLink,
  stripeAnnualLink,
}: Props) {
  const { t } = useLocale();
  const [play, setPlay] = useState<Play | null>(null);
  const [isAnnual, setIsAnnual] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const offerRef = useRef<HTMLDivElement>(null);
  const sentOfferKeys = useRef(new Set<string>());

  const lockedScenarios = useMemo(
    () => SIM_SCENARIOS.filter((s) => isLocked(s, hasPro)),
    [hasPro],
  );

  useEffect(() => {
    sendSimEvent("page_view", refSource);
  }, [refSource]);

  // The list and completed-scenario offers are separate placements. Keep the
  // existing event types/ref; scenarioId marks a result placement (list omits it).
  const resultScenarioId =
    play?.chosen && play.chosen.next === undefined ? play.scenario.id : undefined;
  const offerKey = play === null ? "list" : resultScenarioId;
  useEffect(() => {
    const el = offerRef.current;
    if (!offerKey || !el || lockedScenarios.length === 0 || sentOfferKeys.current.has(offerKey)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (sentOfferKeys.current.has(offerKey)) return;
        if (entries.some((e) => e.isIntersecting && (!resultScenarioId || e.intersectionRatio >= 0.5))) {
          sentOfferKeys.current.add(offerKey);
          sendSimEvent("offer_view", refSource, resultScenarioId);
          observer.disconnect();
        }
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [offerKey, resultScenarioId, lockedScenarios.length, refSource]);

  const startScenario = useCallback(
    (scenario: SimScenario) => {
      setPlay({ scenario, stepId: scenario.start, chosen: null });
      sendSimEvent("scenario_start", refSource, scenario.id);
    },
    [refSource],
  );

  const choose = (option: SimOption) => {
    if (!play || play.chosen) return;
    setPlay({ ...play, chosen: option });
    if (option.next === undefined) {
      sendSimEvent("scenario_end", refSource, play.scenario.id);
    }
  };

  const goNext = () => {
    if (!play?.chosen?.next) return;
    setPlay({ ...play, stepId: play.chosen.next, chosen: null });
  };

  const handleUnlock = async (scenarioId?: string) => {
    sendSimEvent("unlock_click", refSource, scenarioId);
    if (!isLoggedIn) {
      // Wiki から来た人は登録元を wiki のまま残す（auth/callback が signup_source に保存）
      const fromWiki = refSource?.startsWith("wiki") ?? false;
      const params = new URLSearchParams({
        next: "/simulator",
        ref: fromWiki ? "wiki" : CHECKOUT_REF,
        page: fromWiki ? "simulator-unlock" : "unlock",
      });
      window.location.href = `/login?${params.toString()}`;
      return;
    }

    setIsCheckingOut(true);
    sendSimEvent("checkout_start", refSource, scenarioId);
    try {
      const res = await fetchWithTimeout("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: isAnnual ? "annual" : "monthly", ref: CHECKOUT_REF }),
        timeoutMs: CHECKOUT_TIMEOUT_MS,
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string | null; fallback?: boolean };
        if (json.url && !json.fallback) {
          window.location.href = json.url;
          return;
        }
      }
    } catch (err: unknown) {
      clientLogger.error("simulator.checkout_failed", {}, err instanceof Error ? err : new Error(String(err)));
    }
    const fallbackUrl = isAnnual ? stripeAnnualLink : stripePaymentLink;
    if (fallbackUrl) {
      window.location.href = fallbackUrl;
      return;
    }
    setIsCheckingOut(false);
  };

  const renderOffer = (scenarioId?: string) =>
    lockedScenarios.length > 0 && (
      <div ref={offerRef} className={`rounded-2xl border border-yellow-500/30 bg-zinc-900 p-5 ${scenarioId ? "mt-4" : ""}`}>
        <h2 className="text-base font-bold text-white mb-1">
          {t("simulator.offerTitle", { n: SIM_TOTAL_SCENARIOS })}
        </h2>
        <p className="text-sm text-zinc-400 mb-3">{t("simulator.offerBody")}</p>
        <ul className="mb-4 text-sm text-zinc-300 space-y-1">
          {lockedScenarios.map((s) => (
            <li key={s.id}>🔒 {s.title}</li>
          ))}
        </ul>

        <div className="flex items-center gap-2 mb-2">
          <span className={`text-xs ${!isAnnual ? "text-white font-semibold" : "text-zinc-400"}`}>{t("proModal.monthly")}</span>
          <button
            type="button"
            role="switch"
            aria-checked={isAnnual}
            aria-label={t("proModal.togglePlan")}
            onClick={() => setIsAnnual((v) => !v)}
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${isAnnual ? "bg-emerald-600" : "bg-zinc-600"}`}
          >
            <span className={`inline-block h-3 w-3 rounded-full bg-white shadow transition-transform ${isAnnual ? "translate-x-5" : "translate-x-1"}`} />
          </button>
          <span className={`text-xs ${isAnnual ? "text-white font-semibold" : "text-zinc-400"}`}>{t("proModal.annual")}</span>
        </div>
        {/* Why: 価格の文言は pro.* を使い、Stripe の価格を変える日に1か所で直せるようにする */}
        <p className={`text-white font-bold text-sm ${scenarioId ? "mb-4" : ""}`}>
          {isAnnual ? t("pro.annualPrice") : t("pro.monthlyPrice")}
        </p>
        {!scenarioId && <p className="text-emerald-300 text-xs mb-4">{t("pro.trialBadge")}</p>}

        <button
          type="button"
          onClick={() => handleUnlock(scenarioId)}
          disabled={isCheckingOut}
          className="w-full bg-yellow-500 hover:bg-yellow-400 disabled:opacity-60 text-black font-semibold py-3 rounded-xl min-h-[44px]"
        >
          {isCheckingOut
            ? t("common.loading")
            : isLoggedIn
              ? t("simulator.unlock")
              : t("simulator.unlockSignIn")}
        </button>
        <p className="text-xs text-zinc-500 mt-2">{t("simulator.offerNote")}</p>
      </div>
    );

  // ── 局面を解いている画面 ─────────────────────────────────────
  if (play) {
    const step = play.scenario.steps[play.stepId];
    if (!step) {
      // データ不整合（validateScenario のテストで防いでいる）でも画面は壊さない
      return (
        <main className="max-w-xl mx-auto px-4 py-8">
          <button type="button" onClick={() => setPlay(null)} className="text-sm text-zinc-400 underline">
            {t("simulator.backToList")}
          </button>
        </main>
      );
    }
    const ended = play.chosen?.next === undefined && play.chosen !== null;
    const outcome = play.chosen?.outcome;

    return (
      <main className="max-w-xl mx-auto px-4 py-8">
        <button
          type="button"
          onClick={() => setPlay(null)}
          className="text-sm text-zinc-400 hover:text-white min-h-[44px]"
        >
          ← {t("simulator.backToList")}
        </button>
        <p className="text-xs text-emerald-400 mt-2">{play.scenario.position}</p>
        <h1 className="text-lg font-bold text-white mb-4">{play.scenario.title}</h1>

        <div className="rounded-xl border border-white/10 bg-zinc-900 p-4 mb-4">
          <p className="text-sm text-zinc-200">{step.prompt}</p>
        </div>

        <div className="flex flex-col gap-2">
          {step.options.map((opt) => {
            const picked = play.chosen?.id === opt.id;
            return (
              <button
                type="button"
                key={opt.id}
                onClick={() => choose(opt)}
                disabled={play.chosen !== null}
                className={`text-left text-sm rounded-lg border px-4 py-3 min-h-[44px] transition-colors ${
                  picked
                    ? "border-emerald-500 bg-emerald-500/10 text-white"
                    : "border-white/10 bg-zinc-900/60 text-zinc-200 hover:border-white/30 disabled:opacity-50"
                }`}
              >
                {opt.text}
              </button>
            );
          })}
        </div>

        {play.chosen && (
          <div className="mt-4 rounded-xl border border-white/10 bg-zinc-900 p-4" aria-live="polite">
            {outcome && (
              <p className="text-sm font-bold text-white mb-1">{t(`simulator.outcome.${outcome}`)}</p>
            )}
            <p className="text-sm text-zinc-300">{play.chosen.feedback}</p>
            {!ended && (
              <button
                type="button"
                onClick={goNext}
                className="mt-3 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold px-4 py-2 rounded-lg min-h-[44px]"
              >
                {t("simulator.next")}
              </button>
            )}
            {ended && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => startScenario(play.scenario)}
                  className="border border-white/20 text-zinc-200 text-sm px-4 py-2 rounded-lg min-h-[44px]"
                >
                  {t("simulator.playAgain")}
                </button>
              </div>
            )}
          </div>
        )}
        {ended && renderOffer(play.scenario.id)}
      </main>
    );
  }

  // ── 局面の一覧 ────────────────────────────────────────────────
  const playable = SIM_SCENARIOS.filter((s) => !isLocked(s, hasPro));

  return (
    <main className="max-w-xl mx-auto px-4 py-8">
      <h1 className="text-xl font-bold text-white">{t("simulator.title")}</h1>
      <p className="text-sm text-zinc-400 mt-1 mb-6">{t("simulator.subtitle")}</p>

      <ul className="flex flex-col gap-2 mb-8">
        {playable.map((s) => (
          <li key={s.id} className="rounded-xl border border-white/10 bg-zinc-900 p-4">
            <p className="text-xs text-emerald-400">{s.position}</p>
            <p className="text-sm font-semibold text-white">{s.title}</p>
            <button
              type="button"
              onClick={() => startScenario(s)}
              className="mt-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold px-4 py-2 rounded-lg min-h-[44px]"
            >
              {s.tier === "free" ? t("simulator.playFree") : t("simulator.play")}
            </button>
          </li>
        ))}
      </ul>

      {renderOffer()}
    </main>
  );
}
