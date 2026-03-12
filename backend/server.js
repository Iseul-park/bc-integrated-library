require("dotenv").config();

const express = require("express");
const axios = require("axios");
const cheerio = require("cheerio");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json());

async function getBookInfo(isbn) {
  const response = await axios.get("https://openapi.naver.com/v1/search/book.json", {
    params: { query: isbn },
    headers: {
      "X-Naver-Client-Id": process.env.NAVER_CLIENT_ID,
      "X-Naver-Client-Secret": process.env.NAVER_CLIENT_SECRET,
    },
  });
  return response.data.items[0].image || null;
}

app.post("/search", async (req, res) => {
  const query = req.body.query;

  console.log("Received search query:", query);
  if (!query) return res.status(400).send("검색어 필요");

  try {
    const vplUrl = `https://vpl.bibliocommons.com/v2/search?query=${encodeURIComponent(query)}&searchType=smart`;
    const bplUrl = `https://burnaby.bibliocommons.com/v2/search?query=${encodeURIComponent(query)}&searchType=smart`;

    const [vplResults, bplResults] = await Promise.all([
      getTitles(vplUrl, "VPL", query),
      getTitles(bplUrl, "BPL", query),
    ]);

    const results = [...vplResults, ...bplResults];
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

  const titles = [];
  if (data.entities && data.entities.bibs) {
    //console.log("data entities:", data.entities);
    for (const key in data.entities.bibs) {
      const item = data.entities.bibs[key];
      //console.log("data item:", item);
      if (item.briefInfo && item.briefInfo.title) {
        const bookTitle =
          item.briefInfo.primaryLanguage === "eng" ? item.briefInfo.title : item.briefInfo.multiscriptTitle;
        //const isbn = item.briefInfo.isbns[0];

        if (bookTitle && bookTitle.toLowerCase().includes(searchQuery.toLowerCase())) {
          //console.log("data item:", item);
          titles.push({
            title: bookTitle,
            author:
              item.briefInfo.primaryLanguage === "eng" ? item.briefInfo.authors : item.briefInfo.multiscriptAuthor,
            publicationDate: item.briefInfo.publicationDate,
            library: source,
            isbns: item.briefInfo.isbns[0],
            img: item.briefInfo.primaryLanguage === "kor" ? await getBookInfo(item.briefInfo.isbns[0]) : null,
            availability: item.availability
              ? item.availability.status === "AVAILABLE"
                ? "Available"
                : "Not Available"
              : "Unknown",
            id: item.id,
          });
        }
      }
    }
  }
  console.log(`Found ${titles.length} matching titles in ${source}`);
  console.log("Matching titles:", titles);
  return titles;
}

app.listen(5000, () => console.log("Server running on port 5000"));
