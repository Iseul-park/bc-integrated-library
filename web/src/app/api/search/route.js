export const runtime = "nodejs";

import axios from "axios";
import { load } from "cheerio";

const imgCache = {};

async function getGoogleBookImg(isbn) {
  if (!isbn) return null;
  const cacheKey = `google:${isbn}`;
  if (cacheKey in imgCache) return imgCache[cacheKey];

  try {
    const response = await axios.get("https://www.googleapis.com/books/v1/volumes", {
      params: { q: `isbn:${isbn}`, maxResults: 1 },
      timeout: 5000,
    });
    const rawImg =
      response.data.items?.[0]?.volumeInfo?.imageLinks?.thumbnail ||
      response.data.items?.[0]?.volumeInfo?.imageLinks?.smallThumbnail ||
      null;
    const img = rawImg ? rawImg.replace("http://", "https://") : null;
    imgCache[cacheKey] = img;
    return img;
  } catch (err) {
    console.error("Google Books API error:", err.message);
    imgCache[cacheKey] = null;
    return null;
  }
}

async function getEngBookImg(isbn) {
  if (!isbn) return null;
  const cacheKey = `eng:${isbn}`;
  if (cacheKey in imgCache) return imgCache[cacheKey];

  const openLibraryUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;

  try {
    const response = await axios.get(openLibraryUrl, {
      validateStatus: (status) => status === 200 || status === 404,
      timeout: 5000,
    });
    if (response.status === 200) {
      imgCache[cacheKey] = openLibraryUrl;
      return openLibraryUrl;
    }
  } catch (err) {
    console.error("Open Library check error:", err.message);
  }

  return await getGoogleBookImg(isbn);
}

async function getTitles(url, source, searchQuery) {
  let res;
  try {
    res = await axios.get(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      timeout: 10000,
    });
  } catch (err) {
    console.error(`Library request error (${source}):`, err.response?.status || err.message);
    return [];
  }

  const $ = load(res.data);

  const scriptContent = $('script[type="application/json"][data-iso-key="_0"]').html();
  if (!scriptContent) return [];

  const data = JSON.parse(scriptContent);
  const candidates = [];

  if (data.entities && data.entities.bibs) {
    for (const key in data.entities.bibs) {
      const item = data.entities.bibs[key];
      //console.log("item:", item);
      if (item.briefInfo && item.briefInfo.title) {
        const language = (item.briefInfo.primaryLanguage || "").toLowerCase();
        if (language !== "eng" && language !== "kor") continue;

        const bookTitle = language === "eng" ? item.briefInfo.title : item.briefInfo.multiscriptTitle;
        const isbn = item.briefInfo.isbns?.[0];

        if (bookTitle && bookTitle.toLowerCase().includes(searchQuery.toLowerCase())) {
          candidates.push({ item, bookTitle, isbn, language });
        }
      }
    }
  }

  const titles = await Promise.all(
    candidates.map(async ({ item, bookTitle, isbn, language }) => ({
      title: bookTitle,
      author:
        language === "eng"
          ? item.briefInfo.authors
          : item.briefInfo.multiscriptAuthor
            ? item.briefInfo.multiscriptAuthor
            : item.briefInfo.authors,
      publicationDate: item.briefInfo.publicationDate,
      format: item.briefInfo.format,
      library: source,
      isbns: isbn,
      img: await getEngBookImg(isbn),
      availability: item.availability
        ? item.availability.status === "AVAILABLE"
          ? "Available"
          : "Not Available"
        : "Unknown",
      id: item.id,
    })),
  );

  console.log(`Found ${titles.length} matching titles in ${source}`);
  return titles;
}

export async function POST(request) {
  try {
    let body;

    try {
      body = await request.json();
    } catch (err) {
      return Response.json({ error: "잘못된 요청 형식" }, { status: 400 });
    }

    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query) {
      return Response.json({ error: "검색어 필요" }, { status: 400 });
    }

    const libraries = [
      { code: "VPL", host: "vpl.bibliocommons.com" },
      { code: "BPL", host: "burnaby.bibliocommons.com" },
      { code: "POMO", host: "portmoody.bibliocommons.com" },
      { code: "COQ", host: "coqlibrary.bibliocommons.com" },
    ];

    const resultSets = await Promise.all(
      libraries.map(({ code, host }) => {
        const url = `https://${host}/v2/search?query=${encodeURIComponent(query)}&searchType=smart`;
        return getTitles(url, code, query);
      }),
    );

    return Response.json(resultSets.flat());
  } catch (err) {
    console.error("Search route error:", err);
    return Response.json({ error: "server error" }, { status: 500 });
  }
}
