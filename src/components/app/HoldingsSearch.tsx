"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function HoldingsSearch({
  initial = "",
  suggestions,
  basePath = "/holdings",
}: {
  initial?: string;
  suggestions: string[];
  basePath?: string;
}) {
  const router = useRouter();
  const [value, setValue] = useState(initial);

  function submit(e: FormEvent) {
    e.preventDefault();
    const sym = value.trim().replace(/^\$/, "").toUpperCase().slice(0, 16);
    if (!sym) return;
    const sep = basePath.includes("?") ? "&" : "?";
    router.push(`${basePath}${sep}symbol=${encodeURIComponent(sym)}`);
  }

  return (
    <div>
      <form
        onSubmit={submit}
        className="flex items-center gap-2 rounded-full border border-line bg-white p-1.5 pl-4 shadow-soft transition focus-within:border-[#b9aff0]"
      >
        <Search className="h-4 w-4 shrink-0 text-mute" />
        <input
          value={value}
          onChange={(e) => setValue(e.target.value.toUpperCase().replace(/[^A-Z0-9.^=-]/g, "").slice(0, 16))}
          placeholder="Ticker you hold — BTC, NVDA, COHR…"
          aria-label="Ticker you hold"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className="min-w-0 flex-1 bg-transparent py-2 text-[15px] font-medium text-fg outline-none placeholder:font-normal placeholder:text-mute"
        />
        <button
          type="submit"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#5b48f5] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:bg-[#4a38e0] active:scale-[0.98]"
        >
          Check the reason
        </button>
      </form>
      {suggestions.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-mute">Try</span>
          {suggestions.map((s) => (
            <Link
              key={s}
              href={`${basePath}${basePath.includes("?") ? "&" : "?"}symbol=${encodeURIComponent(s)}`}
              className="rounded-full border border-line bg-white px-2.5 py-1 font-mono text-[10.5px] font-semibold text-fg transition hover:border-[#b9aff0] hover:text-[#4f3ef0]"
            >
              {s}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
