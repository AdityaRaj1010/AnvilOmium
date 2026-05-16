const extractEmails = (text) => {
  if (!text) return [];
  const matches = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g);
  if (!matches) return [];
  // Deduplicate and lowercase
  return [...new Set(matches.map((e) => e.toLowerCase()))];
};

/**
 * Rank extracted emails by likelihood of being a partnership/sponsorship contact.
 *
 * @param {string[]} emails
 * @returns {string[]} Sorted emails (most likely first)
 */
const rankContactEmails = (emails) => {
  const PRIORITY_KEYWORDS = [
    "partner", "sponsor", "campus", "events", "collab",
    "marketing", "community", "outreach", "brand",
  ];
  const DEPRIORITIZE = ["noreply", "no-reply", "support", "help", "info", "sales"];

  return emails.sort((a, b) => {
    const scoreA = PRIORITY_KEYWORDS.some((kw) => a.includes(kw)) ? 10 : 0
                 - (DEPRIORITIZE.some((kw) => a.includes(kw)) ? 5 : 0);
    const scoreB = PRIORITY_KEYWORDS.some((kw) => b.includes(kw)) ? 10 : 0
                 - (DEPRIORITIZE.some((kw) => b.includes(kw)) ? 5 : 0);
    return scoreB - scoreA;
  });
};

/**
 * Infer a likely partnership email from a domain.
 * Tries common patterns in order of likelihood.
 *
 * @param {string} domain - e.g. "razorpay.com"
 * @returns {string[]} Candidate emails
 */
const inferContactEmails = (domain) => {
  if (!domain) return [];
  const d = domain.replace(/^(https?:\/\/)?(www\.)?/, "").split("/")[0].toLowerCase();
  return [
    `partnerships@${d}`,
    `campus@${d}`,
    `events@${d}`,
    `sponsor@${d}`,
    `marketing@${d}`,
    `hello@${d}`,
  ];
};

/**
 * Determine contact confidence based on how the email was obtained.
 *
 * @param {"scraped"|"inferred"|"provided"} source
 * @param {string} email
 * @returns {"HIGH"|"MEDIUM"|"LOW"}
 */
const assessConfidence = (source, email) => {
  if (source === "provided") return "HIGH";
  if (source === "scraped") {
    const goodPattern = /^(partner|sponsor|campus|event|collab|marketing)/;
    return goodPattern.test(email.split("@")[0]) ? "HIGH" : "MEDIUM";
  }
  return "LOW";
};

/**
 * Parse a contact result from n8n's Contact Agent webhook response.
 * Normalises various response shapes into a standard object.
 *
 * @param {object} raw - Raw JSON from n8n
 * @returns {{ contactEmail: string, contactPage: string, contactConfidence: string }}
 */
const parseContactAgentResult = (raw) => {
  if (!raw) return { contactEmail: "", contactPage: "", contactConfidence: "UNKNOWN" };

  return {
    contactEmail:      (raw.contactEmail || raw.email || "").toLowerCase().trim(),
    contactPage:       raw.contactPage   || raw.contactUrl || "",
    contactConfidence: ["HIGH", "MEDIUM", "LOW"].includes(raw.contactConfidence)
                         ? raw.contactConfidence
                         : "UNKNOWN",
  };
};

module.exports = {
  extractEmails,
  rankContactEmails,
  inferContactEmails,
  assessConfidence,
  parseContactAgentResult,
};