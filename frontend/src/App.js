import "./index.css";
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

export default function App() {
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
    const keyword = (forcedQuery ?? query).trim();
    if (!keyword) return;

    setQuery(keyword);
    addSearchHistory(keyword);
    setHasResults(true);
    setLoading(true);
    try {
      const res = await fetch("http://localhost:5000/search", {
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-100 to-gray-200 p-6 font-sans">
      <h1 className="text-4xl font-extrabold text-center text-gray-800 mb-6">BC Library Search</h1>

      <div className="flex justify-center mb-6">
        <input
          className="border rounded-l-lg px-5 py-2 w-72 shadow focus:outline-none focus:ring-2 focus:ring-blue-500 transition"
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
          className="bg-blue-500 text-white px-6 py-2 rounded-r-lg shadow hover:bg-blue-600 transition transform hover:scale-105"
          onClick={search}
        >
          Search
        </button>
      </div>

      {searchHistory.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 mb-6">
          <span className="text-xs font-semibold text-gray-500 mr-1">Recent:</span>
          {showHistory &&
            searchHistory.map((term) => (
              <span
                key={term}
                className="flex items-center bg-white border border-gray-300 rounded-full px-3 py-1 text-sm shadow-sm"
              >
                <button className="hover:text-blue-600 transition mr-1" onClick={() => search(term)}>
                  {term}
                </button>
                <button
                  className="text-gray-400 hover:text-red-500 transition leading-none"
                  aria-label={`Delete ${term}`}
                  onClick={() => deleteHistoryItem(term)}
                >
                  ×
                </button>
              </span>
            ))}
          <button className="text-xs text-gray-400 hover:text-gray-600 underline transition" onClick={toggleHistory}>
            {showHistory ? "Hide" : "Show"}
          </button>
        </div>
      )}

      {loading && <p className="text-center text-gray-500 animate-pulse">Loading...</p>}

      {!loading && (
        <div>
          {/* Tab button */}
          <div className="mb-4 md:hidden">
            <label className="sr-only" htmlFor="library-filter-select">
              Library filter
            </label>
            <select
              id="library-filter-select"
              className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm font-medium text-gray-700 shadow-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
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

          <div className="hidden md:flex md:flex-wrap md:justify-center mb-6 gap-3">
            {LIBRARY_TABS.map((tab) => (
              <button
                key={tab}
                className={`px-6 py-2 rounded-md font-semibold text-sm transition ${
                  activeTab === tab
                    ? "bg-blue-500 text-white shadow-lg"
                    : "bg-white border text-gray-700 hover:bg-gray-100"
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {getTabLabel(tab)}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {hasResults && results[activeTab].length === 0 ? (
              <div className="col-span-full rounded-xl border border-blue-200 bg-blue-50 px-6 py-8 text-center text-blue-800">
                No results found for this library. Try another keyword or switch tabs.
              </div>
            ) : (
              results[activeTab].map((item, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-xl p-4 shadow-md hover:shadow-xl transform hover:-translate-y-1 transition duration-300 flex"
                >
                  {item.img ? (
                    <img
                      src={item.img}
                      alt={item.title}
                      className="w-26 h-40 object-cover rounded mr-4 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-26 h-40 rounded mr-4 flex-shrink-0 bg-slate-100 border border-slate-200 flex items-center justify-center text-center px-4">
                      <span className="text-xs font-semibold tracking-wide text-slate-500">NO IMAGE</span>
                    </div>
                  )}

                  <div className="flex flex-col justify-between">
                    <h2 className="font-bold text-lg mb-1 text-gray-800">
                      <a
                        href={`https://${LIBRARY_META[item.library].host}/v2/record/${item.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline text-blue-600"
                      >
                        {item.title}
                      </a>
                    </h2>
                    <p className="text-gray-600 mb-1">
                      <span className="font-medium">Author:</span> {item.author || "Unknown"}
                    </p>
                    <p className="text-gray-600 mb-1">
                      <span className="font-medium">Format:</span> {item.format}
                    </p>
                    <p className="text-gray-600 mb-1">
                      <span className="font-medium">Publication:</span> {item.publicationDate || "N/A"}
                    </p>
                    <p className="text-gray-600 mb-1">
                      <span className="font-medium">ISBN:</span>{" "}
                      {Array.isArray(item.isbns) ? item.isbns.join(", ") : item.isbns}
                    </p>
                    <span className="inline-block px-2 py-0.5 rounded text-xs font-semibold bg-blue-100 text-blue-700 mb-1">
                      {LIBRARY_META[item.library]?.name || item.library}
                    </span>
                    {item.availability && (
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                          item.availability === "Available" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                        }`}
                      >
                        {item.availability}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
