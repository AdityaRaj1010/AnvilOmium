const https = require("https");
const logger = require("../utils/logger");

/**
 * Generic HTTPS GET helper.
 */
const httpsGet = (url) =>
  new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = "";
      res.on("data", (c) => (data += c));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse error: ${data.slice(0, 200)}`)); }
      });
    }).on("error", reject);
  });

/**
 * Search via SerpAPI (Google results).
 * Requires SERPAPI_KEY in .env
 */
const searchWithSerpApi = async (query, numResults = 10) => {
  const key = process.env.SERPAPI_KEY;
  if (!key) return null;

  const url = `https://serpapi.com/search.json?q=${encodeURIComponent(query)}&num=${numResults}&api_key=${key}`;
  try {
    const data = await httpsGet(url);
    return (data.organic_results || []).map((r) => ({
      title: r.title,
      link: r.link,
      snippet: r.snippet,
    }));
  } catch (err) {
    logger.warn(`SerpAPI search failed: ${err.message}`);
    return null;
  }
};

/**
 * Search via Google Custom Search JSON API.
 * Requires GOOGLE_CSE_KEY and GOOGLE_CSE_CX in .env
 */
const searchWithGoogleCse = async (query, numResults = 10) => {
  const key = process.env.GOOGLE_CSE_KEY;
  const cx  = process.env.GOOGLE_CSE_CX;
  if (!key || !cx) return null;

  const url = `https://www.googleapis.com/customsearch/v1?key=${key}&cx=${cx}&q=${encodeURIComponent(query)}&num=${numResults}`;
  try {
    const data = await httpsGet(url);
    return (data.items || []).map((r) => ({
      title: r.title,
      link: r.link,
      snippet: r.snippet,
    }));
  } catch (err) {
    logger.warn(`Google CSE search failed: ${err.message}`);
    return null;
  }
};

/**
 * Curated sponsor seed data used as fallback when no search API is configured.
 * Expand this with real companies relevant to your hackathon's domain.
 */
const FALLBACK_SPONSORS = [
  { title: "Coding Blocks", link: "https://codingblocks.com",              snippet: "Premier coding education platform for students and developers." },
  { title: "Scaler",         link: "https://scaler.com",                   snippet: "Tech upskilling platform for software engineers." },
  { title: "GeeksforGeeks",  link: "https://geeksforgeeks.org",            snippet: "Computer science portal and coding community." },
  { title: "Razorpay",       link: "https://razorpay.com",                 snippet: "Fintech startup for payments and financial tools." },
  { title: "Zoho",           link: "https://zoho.com",                     snippet: "SaaS company offering productivity tools for businesses." },
  { title: "CRED",           link: "https://cred.club",                    snippet: "Fintech company rewarding responsible credit card users." },
  { title: "Postman",        link: "https://postman.com",                  snippet: "API platform used globally by developers." },
  { title: "Notion",         link: "https://notion.so",                    snippet: "Productivity platform for students and teams." },
  { title: "WeWork",         link: "https://wework.co.in",                 snippet: "Coworking spaces with event hosting capabilities." },
  { title: "Third Wave Coffee", link: "https://thirdwavecoffeeroasters.com", snippet: "Specialty coffee brand popular with the tech community." },
];

/**
 * Main search function. Tries SerpAPI → Google CSE → Fallback dataset.
 *
 * @param {string} query - Search query string
 * @param {number} numResults - Max results to return
 * @returns {Promise<Array<{title, link, snippet}>>}
 */
const searchSponsors = async (query, numResults = 10) => {
  logger.debug(`[Search] Query: "${query}"`);

  const serpResults = await searchWithSerpApi(query, numResults);
  if (serpResults) {
    logger.info(`[Search] SerpAPI returned ${serpResults.length} results`);
    return serpResults;
  }

  const cseResults = await searchWithGoogleCse(query, numResults);
  if (cseResults) {
    logger.info(`[Search] Google CSE returned ${cseResults.length} results`);
    return cseResults;
  }

  logger.n8nFallback("searchService", "No search API configured — using curated seed data");
  return FALLBACK_SPONSORS.slice(0, numResults);
};

module.exports = { searchSponsors };