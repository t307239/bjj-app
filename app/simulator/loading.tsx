// ページ遷移時の loading skeleton。NavBar + 問題カードの概形を即時表示。
export default function SimulatorLoading() {
  return (
    <div className="min-h-[100dvh] bg-zinc-950">
      <div className="bg-zinc-900 border-b border-white/10 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="h-5 w-20 bg-white/10 rounded animate-pulse" />
          <div className="h-8 w-8 bg-white/10 rounded-full animate-pulse" />
        </div>
      </div>
      <main className="max-w-xl mx-auto px-4 py-8 space-y-2">
        <div className="h-6 w-48 bg-white/10 rounded animate-pulse mb-6" />
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-24 bg-zinc-900 rounded-xl border border-white/10 animate-pulse" />
        ))}
      </main>
    </div>
  );
}
