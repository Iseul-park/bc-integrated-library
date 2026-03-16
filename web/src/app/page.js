"use client";

import { useEffect, useState } from "react";

const LIBRARY_META = {
  VPL: {
    name: "Vancouver Public Library",
    host: "vpl.bibliocommons.com",
  },
  BPL: {
    name: "Burnaby Public Library",
    host: "burnaby.bibliocommons.com",
  },
  POMO: {
    name: "Port Moody Public Library",
    host: "portmoody.bibliocommons.com",
  },
  COQ: {
    name: "Coquitlam Public Library",
    host: "coqlibrary.bibliocommons.com",
  },
};

const LIBRARY_TABS = ["ALL", "VPL", "BPL", "POMO", "COQ"];
const SEARCH_HISTORY_KEY = "bc-library-search-history";
const SEARCH_HISTORY_VISIBLE_KEY = "bc-library-search-history-visible";
const HISTORY_LIMIT = 12;

function createInitialResults() {
  return { ALL: [], VPL: [], BPL: [], POMO: [], COQ: [] };
}

export default function Page() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(createInitialResults);
  const [activeTab, setActiveTab] = useState("ALL");
  const [loading, setLoading] = useState(false);
  const [hasResults, setHasResults] = useState(false);
  const [searchHistory, setSearchHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(true);

  useEffect(() => {
    try {
      const savedHistory = localStorage.getItem(SEARCH_HISTORY_KEY);
      const savedVisible = localStorage.getItem(SEARCH_HISTORY_VISIBLE_KEY);

      if (savedHistory) {
        const parsed = JSON.parse(savedHistory);
        if (Array.isArray(parsed)) {
          setSearchHistory(parsed);
        }
      }

      if (savedVisible !== null) {
        setShowHistory(savedVisible === "true");
      }
    } catch (err) {
      console.error("Failed to load search history:", err);
    }
  }, []);

  const persistHistory = (nextHistory) => {
    setSearchHistory(nextHistory);
    localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(nextHistory));
  };

  const addSearchHistory = (keyword) => {
    const normalized = keyword.trim();
    if (!normalized) return;

    const nextHistory = [
      normalized,
      ...searchHistory.filter((item) => item.toLowerCase() !== normalized.toLowerCase()),
    ].slice(0, HISTORY_LIMIT);

    persistHistory(nextHistory);
  };

  const deleteHistoryItem = (keyword) => {
    const nextHistory = searchHistory.filter((item) => item !== keyword);
    persistHistory(nextHistory);
  };

  const toggleHistory = () => {
    const nextVisible = !showHistory;
    setShowHistory(nextVisible);
    localStorage.setItem(SEARCH_HISTORY_VISIBLE_KEY, String(nextVisible));
  };

  const search = async (forcedQuery) => {
    const baseQuery = typeof forcedQuery === "string" ? forcedQuery : query;
    const keyword = baseQuery.trim();
    if (!keyword) return;

    setQuery(keyword);
    addSearchHistory(keyword);
    setHasResults(true);
    setLoading(true);
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: keyword }),
      });
      const data = await res.json();

      const grouped = { ...createInitialResults(), ALL: data };
      data.forEach((item) => {
        if (grouped[item.library]) {
          grouped[item.library].push(item);
        }
      });

      setResults(grouped);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getTabLabel = (tab) => {
    const baseLabel = tab === "ALL" ? "All Libraries" : LIBRARY_META[tab].name;
    if (!hasResults) return baseLabel;
    return `${baseLabel} (${results[tab].length})`;
  };

  const activeCount = hasResults ? results[activeTab].length : 0;

  return (
    <div className="relative min-h-screen overflow-hidden bg-slate-950 text-slate-100">
      <div className="page-aurora page-aurora-left" aria-hidden="true" />
      <div className="page-aurora page-aurora-right" aria-hidden="true" />

      <main className="relative mx-auto w-full max-w-7xl px-4 pb-12 pt-10 sm:px-6 lg:px-8">
        <section className="glass-panel fade-up rounded-3xl p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-blue-300">Metro Vancouver</p>
              <h1 className="hero-title mt-2 text-4xl font-bold leading-tight text-white sm:text-5xl">
                BC Library Search
              </h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-200 sm:text-base">
                One search bar, multiple public library catalogs. Find titles faster and jump directly to each record.
              </p>
            </div>
            <div className="rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-center backdrop-blur-md">
              <p className="text-xs uppercase tracking-[0.2em] text-slate-300">Current View</p>
              <p className="mt-1 text-2xl font-bold text-blue-300">{activeCount}</p>
              <p className="text-xs text-slate-300">results in {getTabLabel(activeTab).replace(/ \(.*\)$/, "")}</p>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <input
              className="w-full rounded-2xl border border-white/25 bg-white/95 px-5 py-3 text-slate-900 shadow-lg outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-300"
              placeholder="Search titles..."
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  search();
                }
              }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <button
              className="rounded-2xl bg-blue-500 px-8 py-3 font-semibold text-white shadow-lg transition-all duration-200 ease-out hover:bg-blue-400 max-md:hover:scale-[1.03] max-md:hover:shadow-[0_10px_30px_rgba(96,165,250,0.45)] md:hover:-translate-y-0.5 md:hover:shadow-xl active:scale-[0.98] active:bg-blue-600"
              onClick={() => search()}
            >
              Search
            </button>
          </div>

          {searchHistory.length > 0 && (
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">Recent</span>
              {showHistory &&
                searchHistory.map((term) => (
                  <span
                    key={term}
                    className="inline-flex items-center rounded-full border border-white/30 bg-slate-900/60 px-3 py-1 text-sm text-slate-100"
                  >
                    <button className="transition hover:text-blue-300" onClick={() => search(term)}>
                      {term}
                    </button>
                    <button
                      className="ml-2 text-slate-400 transition hover:text-rose-300"
                      aria-label={`Delete ${term}`}
                      onClick={() => deleteHistoryItem(term)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              <button
                className="text-xs font-medium uppercase tracking-wider text-slate-300 underline underline-offset-2 transition hover:text-white"
                onClick={toggleHistory}
              >
                {showHistory ? "Hide" : "Show"}
              </button>
            </div>
          )}
        </section>

        <section className="mt-8 fade-up" style={{ animationDelay: "120ms" }}>
          <div className="mb-4 md:hidden">
            <label className="sr-only" htmlFor="library-filter-select">
              Library filter
            </label>
            <select
              id="library-filter-select"
              className="w-full rounded-2xl border border-white/20 bg-slate-900/70 px-4 py-3 text-sm font-semibold text-white shadow-lg backdrop-blur-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-300"
              value={activeTab}
              onChange={(e) => setActiveTab(e.target.value)}
            >
              {LIBRARY_TABS.map((tab) => (
                <option key={tab} value={tab}>
                  {getTabLabel(tab)}
                </option>
              ))}
            </select>
          </div>

          <div className="hidden flex-wrap gap-2 md:flex">
            {LIBRARY_TABS.map((tab) => (
              <button
                key={tab}
                className={`rounded-full px-5 py-2 text-sm font-semibold transition ${
                  activeTab === tab
                    ? "bg-gradient-to-r from-blue-700 to-blue-400 text-white shadow-lg"
                    : "border border-white/20 bg-slate-900/50 text-slate-100 hover:bg-slate-800"
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {getTabLabel(tab)}
              </button>
            ))}
          </div>

          {loading && <p className="mt-8 text-center text-base font-medium text-slate-300 animate-pulse">Loading...</p>}

          {!loading && (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {hasResults && results[activeTab].length === 0 ? (
                <div className="col-span-full rounded-2xl border border-blue-300/40 bg-blue-100/10 px-6 py-10 text-center text-blue-100">
                  No results found for this library. Try another keyword or switch tabs.
                </div>
              ) : (
                results[activeTab].map((item, idx) => (
                  <article key={idx} className="library-card flex gap-4 rounded-2xl p-4">
                    {item.img ? (
                      <img src={item.img} alt={item.title} className="h-44 w-28 rounded-xl object-cover shadow-md" />
                    ) : (
                      <div className="flex h-44 w-28 items-center justify-center rounded-xl border border-slate-300/30 bg-slate-200/80 px-3 text-center">
                        <span className="text-[11px] font-semibold tracking-wider text-slate-500">NO IMAGE</span>
                      </div>
                    )}

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <h2 className="line-clamp-2 text-lg font-bold text-slate-900">
                          <a
                            href={`https://${LIBRARY_META[item.library].host}/v2/record/${item.id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="transition hover:text-blue-500 hover:underline"
                          >
                            {item.title}
                          </a>
                        </h2>
                        <p className="mt-2 text-sm text-slate-700">
                          <span className="font-semibold text-slate-800">Author:</span> {item.author || "Unknown"}
                        </p>
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-800">Format:</span> {item.format}
                        </p>
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-800">Publication:</span>{" "}
                          {item.publicationDate || "N/A"}
                        </p>
                        <p className="text-sm text-slate-700">
                          <span className="font-semibold text-slate-800">ISBN:</span>{" "}
                          {Array.isArray(item.isbns) ? item.isbns.join(", ") : item.isbns}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <span className="inline-block rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">
                          {LIBRARY_META[item.library]?.name || item.library}
                        </span>
                        {item.availability && (
                          <span
                            className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                              item.availability === "Available"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {item.availability}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="relative border-t border-white/10 bg-slate-950/80 px-6 py-5 text-center text-sm text-slate-300 backdrop-blur-sm">
        <p className="font-semibold text-white">Created by Iseul Park</p>
        <p className="mt-1">
          <a
            href="mailto:shannon.iseul.p@gmail.com"
            className="text-blue-300 transition hover:text-blue-200 hover:underline"
          >
            shannon.iseul.p@gmail.com
          </a>
        </p>
      </footer>
    </div>
  );
}
