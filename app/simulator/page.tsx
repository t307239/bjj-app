import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import NavBar from "@/components/NavBar";
import SimulatorClient from "@/components/simulator/SimulatorClient";
import { detectServerLocale, makeT } from "@/lib/i18n";
import { hasProAccess } from "@/lib/proAccess";
import { sanitizeRef } from "@/lib/simulator/events";
import { logger } from "@/lib/logger";

const SIMULATOR_META = {
  en: {
    title: "Sparring Simulator Pro",
    description:
      "Solve BJJ positions that branch on your opponent's reaction. Replay only the moments you got wrong.",
  },
  ja: {
    title: "スパーリングシミュレーター Pro",
    description:
      "相手の反応で分かれる柔術の局面を解く。間違えた場面だけをもう一度。",
  },
  pt: {
    title: "Simulador de Sparring Pro",
    description:
      "Resolva posições de BJJ que mudam conforme a reação do oponente. Repita só os momentos em que errou.",
  },
} as const;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await detectServerLocale();
  const m = SIMULATOR_META[locale === "ja" ? "ja" : locale === "pt" ? "pt" : "en"];
  return {
    title: m.title,
    description: m.description,
    alternates: { canonical: "https://bjj-app.net/simulator" },
    // Why: 1/8 の公開判断まで検索には出さない。Wiki の案内からだけ来てもらう。
    robots: { index: false, follow: true },
  };
}

export default async function SimulatorPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const locale = await detectServerLocale();
  const t = makeT(locale);

  const displayName =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    t("dashboard.defaultAthleteName");
  const avatarUrl = user?.user_metadata?.avatar_url || user?.user_metadata?.picture;

  // Why: 有料と14日のお試しの両方を Pro とみなす（lib/proAccess と同じ判定に揃える）
  let hasPro = false;
  let isPaidPro = false;
  if (user) {
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("is_pro, complimentary_trial_until")
      .eq("id", user.id)
      .single();
    if (error) logger.error("simulator.page_profile_error", {}, error as Error);
    hasPro = hasProAccess(profile);
    isPaidPro = profile?.is_pro ?? false;
  }

  return (
    <div className="min-h-[100dvh] bg-zinc-950">
      <NavBar displayName={displayName} avatarUrl={avatarUrl} isPro={isPaidPro} />
      <SimulatorClient
        isLoggedIn={!!user}
        hasPro={hasPro}
        refSource={sanitizeRef(ref)}
        stripePaymentLink={process.env.NEXT_PUBLIC_STRIPE_PAYMENT_LINK || null}
        stripeAnnualLink={process.env.NEXT_PUBLIC_STRIPE_ANNUAL_LINK || null}
      />
    </div>
  );
}
