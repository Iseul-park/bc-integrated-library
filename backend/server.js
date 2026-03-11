const express = require("express");
const axios = require("axios");
const cheerio = require("cheerio");
const cors = require("cors");
const app = express();

app.use(cors());
app.use(express.json());

async function getTitles(url, source) {
  const res = await axios.get(url);
  const $ = cheerio.load(res.data);

  const scriptContent = $('script[type="application/json"][data-iso-key="_0"]').html();
  if (!scriptContent) return [];

  const data = JSON.parse(scriptContent);

  const titles = [];
  if (data.entities && data.entities.bibs) {
    for (const key in data.entities.bibs) {
      const item = data.entities.bibs[key];
      if (item.briefInfo && item.briefInfo.title) {
        titles.push({
          title: item.briefInfo.primaryLanguage === "eng" ? item.briefInfo.title : item.briefInfo.multiscriptTitle,
          author: item.briefInfo.primaryLanguage === "eng" ? item.briefInfo.authors : item.briefInfo.multiscriptAuthor,
          publicationDate: item.briefInfo.publicationDate,
          library: source,
          availability: item.availability
            ? item.availability.status === "AVAILABLE"
              ? "Available"
              : "Not Available"
            : "Unknown",
        });
      }
    }
  }
  return titles;
}

app.post("/search", async (req, res) => {
  const query = req.body.query;

  console.log("Received search query:", query);
  if (!query) return res.status(400).send("검색어 필요");

  try {
    const vplUrl = `https://vpl.bibliocommons.com/v2/search?query=${encodeURIComponent(query)}&searchType=smart`;
    const bplUrl = `https://burnaby.bibliocommons.com/v2/search?query=${encodeURIComponent(query)}&searchType=smart`;

    const [vplResults, bplResults] = await Promise.all([getTitles(vplUrl, "VPL"), getTitles(bplUrl, "BPL")]);

    const results = [...vplResults, ...bplResults];
    res.json(results);
  } catch (err) {
    console.error(err);
    res.status(500).send("server error");
  }
});

app.listen(5000, () => console.log("Server running on port 5000"));
