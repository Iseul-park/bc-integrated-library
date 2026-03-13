import "./index.css";
import { useState } from "react";

export default function App() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState({ VPL: [], BPL: [] });
  const [activeTab, setActiveTab] = useState("VPL");
  const [loading, setLoading] = useState(false);

  const search = async () => {
    if (!query) return;
    setLoading(true);
    try {
      const res = await fetch("http://localhost:5000/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();

      const grouped = { VPL: [], BPL: [] };
      data.forEach((item) => grouped[item.library].push(item));

      setResults(grouped);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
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

      {loading && <p className="text-center text-gray-500 animate-pulse">Loading...</p>}

      {!loading && (
        <>
          {/* Tab button */}
          <div className="flex justify-center mb-6 space-x-4">
            {["VPL", "BPL"].map((tab) => (
              <button
                key={tab}
                className={`px-6 py-2 rounded-md font-semibold text-sm transition ${
                  activeTab === tab
                    ? "bg-blue-500 text-white shadow-lg"
                    : "bg-white border text-gray-700 hover:bg-gray-100"
                }`}
                onClick={() => setActiveTab(tab)}
              >
                {tab === "VPL" ? "Vancouver Public Library" : "Burnaby Public Library"}
              </button>
            ))}
          </div>

          {/* Book Card */}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {results[activeTab].map((item, idx) => (
              <div
                key={idx}
                className="bg-white rounded-xl p-4 shadow-md hover:shadow-xl transform hover:-translate-y-1 transition duration-300 flex"
              >
                {item.img ? (
                  <img src={item.img} alt={item.title} className="w-26 h-40 object-cover rounded mr-4 flex-shrink-0" />
                ) : (
                  <div className="w-26 h-40 rounded mr-4 flex-shrink-0 bg-slate-100 border border-slate-200 flex items-center justify-center text-center px-4">
                    <span className="text-xs font-semibold tracking-wide text-slate-500">NO IMAGE</span>
                  </div>
                )}

                <div className="flex flex-col justify-between">
                  <h2 className="font-bold text-lg mb-1 text-gray-800">
                    <a
                      href={
                        activeTab === "VPL"
                          ? `https://vpl.bibliocommons.com/v2/record/${item.id}`
                          : `https://burnaby.bibliocommons.com/v2/record/${item.id}`
                      }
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
            ))}
          </div>
        </>
      )}
    </div>
  );
}
