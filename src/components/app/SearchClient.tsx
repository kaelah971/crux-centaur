"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ChevronRight,
  LoaderCircle,
  Search,
  X,
} from "lucide-react";
import { fmtCompact, fmtPct, isNum } from "@/lib/format";
import { thesisHref } from "@/lib/thesis-view";
import { openXConnect } from "@/lib/ui-store";
import type { XProfileSummary } from "@/lib/types";
import { cx } from "@/components/ui";
import {
  Avatar,
  MonoTag,
  RegimeTag,
  TickerAvatar,
  UnderlineTabs,
  XGlyph,
} from "./primitives";
import { ThesisCard } from "./ThesisCard";
import type { FeedThesis, SearchAsset } from "@/lib/feed";

type SearchTab = "all" | "assets" | "theses" | "traders";

const QUICK_QUERIES = ["BTC", "NVDA", "AI compute", "memory", "rate cuts", "Copper"];
const EXAMPLE_TRADERS = ["KillaXBT", "aleabitoreddit", "CryptoMichNL"];

function words(q: string): string[] {
  return q.trim().toLowerCase().split(/\s+/).filter(Boolean);
}

export function SearchClient({
  assets,
  theses,
  nowIso,
  initialQuery = "",
  initialTab = "all",
}: {
  assets: SearchAsset[];
  theses: FeedThesis[];
  nowIso: string;
  initialQuery?: string;
  initialTab?: SearchTab;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<SearchTab>(initialTab);
  const [traderLookup, setTraderLookup] = useState<{
    key: string;
    results: XProfileSummary[];
    error?: boolean;
  } | null>(null);
  const q = query.trim();
  const traderTerm = q.replace(/^@+/, "");
  const showTraderResults = traderTerm.length >= 2;
  const traderKey = traderTerm.toLowerCase();

  /* Debounced X trader search — state is only set asynchronously after fetch resolves. */
  useEffect(() => {
    if (!showTraderResults) return;
    const ctrl = new AbortController();
    const key = traderKey;
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/x/search?q=${encodeURIComponent(traderTerm)}`, {
          signal: ctrl.signal,
          cache: "no-store",
        });
        if (!res.ok) throw new Error("search failed");
        const json = (await res.json()) as { results?: XProfileSummary[] };
        setTraderLookup({ key, results: json.results ?? [] });
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        setTraderLookup({ key, results: [], error: true });
      }
    }, 280);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [showTraderResults, traderKey, traderTerm]);

  const currentTraderLookup = traderLookup && traderLookup.key === traderKey ? traderLookup : null;
  const traders = showTraderResults ? currentTraderLookup?.results ?? [] : [];
  const tradersState: "idle" | "loading" | "done" | "error" = !showTraderResults
    ? "idle"
    : !currentTraderLookup
      ? "loading"
      : currentTraderLookup.error
        ? "error"
        : "done";

  const filteredAssets = useMemo(() => {
    const ws = words(q);
    if (ws.length === 0) return assets.slice(0, 24);
    return assets.filter((a) => {
      const hay = `${a.symbol} ${a.name} ${a.regime} ${a.signalLine}`.toLowerCase();
      return ws.every((w) => hay.includes(w));
    });
  }, [assets, q]);

  const filteredTheses = useMemo(() => {
    const ws = words(q);
    if (ws.length === 0) return theses.slice(0, 16);
    return theses.filter(({ thesis, asset }) => {
      const hay = `${asset.symbol} ${asset.name} ${thesis.title} ${thesis.statement} ${
        thesis.category ?? ""
      } ${thesis.wrongIf ?? ""}`.toLowerCase();
      return ws.every((w) => hay.includes(w));
    });
  }, [theses, q]);

  const traderCount = showTraderResults && tradersState === "done" ? traders.length : undefined;

  const totalResults =
    filteredAssets.length +
    filteredTheses.length +
    (showTraderResults && tradersState === "done" ? traders.length : 0);
  const hasQuery = q.length > 0;
  const allEmpty =
    hasQuery &&
    filteredAssets.length === 0 &&
    filteredTheses.length === 0 &&
    (showTraderResults ? tradersState === "done" && traders.length === 0 : true);

  const tabs: { key: SearchTab; label: string; count?: number }[] = [
    { key: "all", label: "Top", count: hasQuery ? totalResults : undefined },
    { key: "assets", label: "Assets", count: hasQuery ? filteredAssets.length : undefined },
    { key: "theses", label: "Theses", count: hasQuery ? filteredTheses.length : undefined },
    { key: "traders", label: "X traders", count: traderCount },
  ];

  const assetRow = (a: SearchAsset) => (
    <Link
      key={a.id}
      href={a.thesisId ? thesisHref(a.id, a.thesisId) : `/terminal?asset=${a.id}`}
      className="group flex items-center gap-3 rounded-[18px] border border-line bg-panel px-3.5 py-3 transition hover:border-line2 hover:bg-panel2"
    >
      <TickerAvatar symbol={a.symbol} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-display text-[13.5px] font-semibold text-fg">{a.symbol}</span>
          <span className="truncate font-mono text-[10px] text-mute">{a.name}</span>
          <RegimeTag regime={a.regime} short />
        </div>
        <p className="mt-1 truncate text-[11.5px] text-dim">{a.signalLine}</p>
      </div>
      <div className="hidden shrink-0 text-right sm:block">
        <div
          className={cx(
            "font-mono text-[12px] font-semibold",
            !isNum(a.openReturn) ? "text-mute" : a.openReturn >= 0 ? "text-[#83deb7]" : "text-[#ff9c96]",
          )}
        >
          {isNum(a.openReturn) ? fmtPct(a.openReturn, 1) : "—"}
        </div>
        <div className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-mute">
          open return
        </div>
      </div>
      <ChevronRight className="h-4 w-4 shrink-0 text-mute transition group-hover:text-fg" />
    </Link>
  );

  const traderRow = (p: XProfileSummary) => (
    <button
      key={p.traderId}
      type="button"
      onClick={() => openXConnect("profile", p.handle)}
      className="group flex w-full items-center gap-3 rounded-[18px] border border-line bg-panel px-3.5 py-3 text-left transition hover:border-line2 hover:bg-panel2"
    >
      <Avatar src={p.avatarUrl} name={p.name || p.handle} size={40} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-display text-[13.5px] font-semibold text-fg">{p.name}</span>
          <XGlyph className="h-3 w-3 shrink-0 text-mute" />
        </div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-mute">
          <span>@{p.handle}</span>
          {typeof p.followers === "number" && (
            <>
              <span className="text-mute/40">·</span>
              <span>{fmtCompact(p.followers)} followers</span>
            </>
          )}
        </div>
      </div>
      <span className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[11.5px] font-medium text-fg transition group-hover:border-line2">
        Preview
      </span>
    </button>
  );

  return (
    <main className="mx-auto max-w-[1120px] px-4 pb-8 pt-4 sm:px-6 lg:px-8 lg:pt-7">
      <div>
        <MonoTag>Search center</MonoTag>
        <h1 className="mt-2 font-display text-[28px] font-semibold leading-[1.08] tracking-[-0.025em] text-fg sm:text-[34px]">
          Find anything.
        </h1>
        <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-dim">
          Live assets, structured theses, themes and tracked X traders — one search across the
          Centaur universe.
        </p>
      </div>

      {/* Search bar */}
      <div className="mt-5 flex h-[56px] items-center gap-3 rounded-full border border-line bg-panel px-5 transition focus-within:border-[#6d5cff]/45">
        <Search className="h-[19px] w-[19px] shrink-0 text-mute" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search BTC, “memory”, “rate cuts”, or @KillaXBT"
          aria-label="Search CRUX"
          className="min-w-0 flex-1 bg-transparent text-[15px] text-fg outline-none placeholder:text-mute"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-panel2 text-mute transition hover:text-fg"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Quick suggestions / actions */}
      {!hasQuery && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="mr-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-mute">
            Try
          </span>
          {QUICK_QUERIES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="rounded-full border border-line bg-panel px-3 py-1.5 text-[11.5px] text-dim transition hover:border-line2 hover:text-fg"
            >
              {s}
            </button>
          ))}
          <Link
            href="/theses?view=my&tab=saved"
            className="ml-auto hidden items-center gap-1 text-[12px] font-medium text-[#9d8fff] hover:underline sm:inline-flex"
          >
            Open My theses <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      )}

      <UnderlineTabs<SearchTab>
        className="mt-5"
        items={tabs}
        value={tab}
        onChange={setTab}
      />

      <div className="mt-4">
        {hasQuery && allEmpty && (
          <div className="rounded-[24px] border border-dashed border-line2 bg-panel/50 px-5 py-10 text-center">
            <h2 className="font-display text-[19px] font-semibold text-fg">
              No matches for “{q}”
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-mute">
              Search checks live tickers and company names, thesis claims and wrong-if rules, and
              X handles or names tracked by Centaur. Try a ticker or a shorter phrase.
            </p>
            <button
              type="button"
              onClick={() => setQuery("")}
              className="mt-4 rounded-full border border-line px-4 py-2 text-[12.5px] font-medium text-fg transition hover:border-line2"
            >
              Clear search
            </button>
          </div>
        )}

        {/* ---------------------------------- TOP ---------------------------------- */}
        {tab === "all" && !allEmpty && (
          <div className="space-y-6">
            {filteredAssets.length > 0 && (
              <section>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <MonoTag>Assets</MonoTag>
                    <h2 className="mt-1 font-display text-[20px] font-semibold tracking-tight text-fg">
                      Setups in the universe
                    </h2>
                  </div>
                  {filteredAssets.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setTab("assets")}
                      className="pb-0.5 text-[12.5px] font-medium text-dim transition hover:text-fg"
                    >
                      See all {filteredAssets.length}
                    </button>
                  )}
                </div>
                <div className="mt-2.5 grid gap-2 lg:grid-cols-2">
                  {filteredAssets.slice(0, 4).map(assetRow)}
                </div>
              </section>
            )}

            {filteredTheses.length > 0 && (
              <section>
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <MonoTag>Structured theses</MonoTag>
                    <h2 className="mt-1 font-display text-[20px] font-semibold tracking-tight text-fg">
                      What traders believe
                    </h2>
                  </div>
                  {filteredTheses.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setTab("theses")}
                      className="pb-0.5 text-[12.5px] font-medium text-dim transition hover:text-fg"
                    >
                      See all {filteredTheses.length}
                    </button>
                  )}
                </div>
                <div className="mt-2.5 grid gap-2.5 lg:grid-cols-2">
                  {filteredTheses.slice(0, 4).map(({ thesis, asset, item }) => (
                    <ThesisCard
                      key={thesis.id}
                      thesis={thesis}
                      asset={asset}
                      item={item}
                      nowIso={nowIso}
                      variant="compact"
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Traders */}
            <section>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <MonoTag>X traders · tracked by Centaur</MonoTag>
                  <h2 className="mt-1 font-display text-[20px] font-semibold tracking-tight text-fg">
                    {showTraderResults ? "Matching tracked accounts" : "Search tracked X accounts"}
                  </h2>
                </div>
                {traderCount != null && traderCount > 2 && (
                  <button
                    type="button"
                    onClick={() => setTab("traders")}
                    className="pb-0.5 text-[12.5px] font-medium text-dim transition hover:text-fg"
                  >
                    See all {traderCount}
                  </button>
                )}
              </div>
              {showTraderResults ? (
                <div className="mt-2.5">
                  {tradersState === "loading" && (
                    <div className="flex items-center gap-2 rounded-[18px] border border-line bg-panel px-4 py-3.5 text-[12.5px] text-mute">
                      <LoaderCircle className="h-4 w-4 animate-spin text-[#9d8fff]" />
                      Searching Centaur&apos;s X directory for “{traderTerm}”…
                    </div>
                  )}
                  {tradersState === "done" && traders.length > 0 && (
                    <div className="grid gap-2 lg:grid-cols-2">{traders.slice(0, 4).map(traderRow)}</div>
                  )}
                  {tradersState === "done" && traders.length === 0 && (
                    <p className="rounded-[18px] border border-line bg-panel px-4 py-3.5 text-[12.5px] leading-relaxed text-mute">
                      No tracked X account matches “{traderTerm}”. Centaur only lists accounts it
                      tracks — CRUX won&apos;t guess a profile.
                    </p>
                  )}
                  {tradersState === "error" && (
                    <p className="rounded-[18px] border border-line bg-panel px-4 py-3.5 text-[12.5px] text-mute">
                      X trader search is unavailable right now. Asset and thesis search still work.
                    </p>
                  )}
                </div>
              ) : (
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {EXAMPLE_TRADERS.map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => openXConnect("profile", h)}
                      className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-2 text-[12px] font-medium text-dim transition hover:border-line2 hover:text-fg"
                    >
                      <XGlyph className="h-3 w-3" /> @{h}
                    </button>
                  ))}
                  <span className="text-[11.5px] text-mute">
                    — or type a handle / name above to find more.
                  </span>
                </div>
              )}
            </section>
          </div>
        )}

        {/* --------------------------------- ASSETS --------------------------------- */}
        {tab === "assets" && (
          <section>
            {filteredAssets.length === 0 ? (
              <p className="rounded-[20px] border border-line bg-panel px-5 py-8 text-center text-[13px] text-mute">
                No live assets match “{q}”.
              </p>
            ) : (
              <div className="grid gap-2 lg:grid-cols-2">{filteredAssets.map(assetRow)}</div>
            )}
          </section>
        )}

        {/* --------------------------------- THESES --------------------------------- */}
        {tab === "theses" && (
          <section>
            {filteredTheses.length === 0 ? (
              <p className="rounded-[20px] border border-line bg-panel px-5 py-8 text-center text-[13px] text-mute">
                No live theses match “{q}”. Try a broader phrase or a ticker.
              </p>
            ) : (
              <div className="grid gap-2.5 lg:grid-cols-2">
                {filteredTheses.slice(0, 30).map(({ thesis, asset, item }) => (
                  <ThesisCard
                    key={thesis.id}
                    thesis={thesis}
                    asset={asset}
                    item={item}
                    nowIso={nowIso}
                    variant="compact"
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* -------------------------------- TRADERS -------------------------------- */}
        {tab === "traders" && (
          <section className="space-y-3">
            <div className="rounded-[20px] border border-line bg-panel px-4 py-4">
              <p className="text-[12.5px] leading-relaxed text-dim">
                Type an X handle or display name above. Results are live tracked accounts from
                Centaur — open one to preview its public profile, 30D track record and the live
                theses it backs before importing.
              </p>
            </div>
            {!showTraderResults && (
              <div className="flex flex-wrap gap-2">
                {EXAMPLE_TRADERS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => openXConnect("profile", h)}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-panel px-3.5 py-2 text-[12px] font-medium text-dim transition hover:border-line2 hover:text-fg"
                  >
                    <XGlyph className="h-3 w-3" /> Preview @{h}
                  </button>
                ))}
              </div>
            )}
            {showTraderResults && tradersState === "loading" && (
              <div className="flex items-center gap-2 rounded-[18px] border border-line bg-panel px-4 py-3.5 text-[12.5px] text-mute">
                <LoaderCircle className="h-4 w-4 animate-spin text-[#9d8fff]" />
                Searching Centaur&apos;s X directory for “{traderTerm}”…
              </div>
            )}
            {showTraderResults && tradersState === "done" && traders.length === 0 && (
              <p className="rounded-[18px] border border-line bg-panel px-4 py-5 text-center text-[12.5px] leading-relaxed text-mute">
                No tracked X account matches “{traderTerm}”. Try a different handle or name.
              </p>
            )}
            {showTraderResults && traders.length > 0 && (
              <div className="grid gap-2 lg:grid-cols-2">{traders.map(traderRow)}</div>
            )}
            {tradersState === "error" && (
              <p className="rounded-[18px] border border-line bg-panel px-4 py-3.5 text-[12.5px] text-mute">
                X trader search is unavailable right now. Try a tracked example above.
              </p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
