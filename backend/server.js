require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cheerio = require("cheerio");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json());

const imgCache = {};

async function getNaverBookImg(isbn) {
  if (!isbn) return null;

  if (isbn in imgCache) {
    return imgCache[isbn];
  }

  try {
    const response = await axios.get("https://openapi.naver.com/v1/search/book.json", {
      params: { query: isbn },
      headers: {
        "X-Naver-Client-Id": process.env.NAVER_CLIENT_ID,
        "X-Naver-Client-Secret": process.env.NAVER_CLIENT_SECRET,
      },
    });

    //console.log("Naver API response - book data :", response.data);
    const img = response.data.items?.[0]?.image || null;

    imgCache[isbn] = img;

    console.log("imgCache:", imgCache);

    return img;
  } catch (err) {
    console.error("Naver API error:", err);
    imgCache[isbn] = null;
    return null;
  }
}

async function getGoogleBookImg(isbn) {
  if (!isbn) return null;

  if (isbn in imgCache) {
    return imgCache[isbn];
  }

  try {
    const response = await axios.get("https://www.googleapis.com/books/v1/volumes", {
      params: {
        q: `isbn:${isbn}`,
        maxResults: 1,
      },
      timeout: 5000,
    });

    const rawImg =
      response.data.items?.[0]?.volumeInfo?.imageLinks?.thumbnail ||
      response.data.items?.[0]?.volumeInfo?.imageLinks?.smallThumbnail ||
      null;

    const img = rawImg ? rawImg.replace("http://", "https://") : null;
    imgCache[isbn] = img;

    return img;
  } catch (err) {
    console.error("Google Books API error:", err.message);
    imgCache[isbn] = null;
    return null;
  }
}

async function getEngBookImg(isbn) {
  if (!isbn) return null;

  if (isbn in imgCache) {
    return imgCache[isbn];
  }

  const openLibraryUrl = `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`;

  try {
    const response = await axios.get(openLibraryUrl, {
      validateStatus: (status) => status === 200 || status === 404,
      timeout: 5000,
    });

    if (response.status === 200) {
      imgCache[isbn] = openLibraryUrl;
      return openLibraryUrl;
    }
  } catch (err) {
    console.error("Open Library check error:", err.message);
  }

  return await getGoogleBookImg(isbn);
}

app.post("/search", async (req, res) => {
  const query = req.body.query;

  console.log("Received search query:", query);
  if (!query) return res.status(400).send("검색어 필요");

  try {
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

    const results = resultSets.flat();
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).send("server error");
  }
});

async function getTitles(url, source, searchQuery) {
  const res = await axios.get(url);
  const $ = cheerio.load(res.data);

  const scriptContent = $('script[type="application/json"][data-iso-key="_0"]').html();
  if (!scriptContent) return [];

  const data = JSON.parse(scriptContent);

  const candidates = [];
  if (data.entities && data.entities.bibs) {
    //console.log("data entities:", data.entities);
    for (const key in data.entities.bibs) {
      const item = data.entities.bibs[key];
      //console.log("data item:", item);
      if (item.briefInfo && item.briefInfo.title) {
        const language = (item.briefInfo.primaryLanguage || "").toLowerCase();
        if (language !== "eng" && language !== "kor") {
          continue;
        }

        const bookTitle = language === "eng" ? item.briefInfo.title : item.briefInfo.multiscriptTitle;
        const isbn = item.briefInfo.isbns?.[0];

        if (bookTitle && bookTitle.toLowerCase().includes(searchQuery.toLowerCase())) {
          //console.log("data item:", item);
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
      img: language === "kor" ? await getNaverBookImg(isbn) : await getEngBookImg(isbn),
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

app.listen(5000, () => console.log("Server running on port 5000"));
