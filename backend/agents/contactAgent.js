const { callN8nAgent } = require("../services/llmService");
const { inferContactEmails, assessConfidence, parseContactAgentResult } = require("../utils/extractContact");
const { buildContactPrompt } = require("../utils/buildPrompt");
const logger = require("../utils/logger");

/**
 * @param {object} sponsor - Sponsor document (needs at least .name, .website)
 * @returns {Promise<{ contactEmail, contactPage, contactConfidence }>}
 */
const contactAgent = async (sponsor) => {
  if (!sponsor) throw new Error("Sponsor is required for contactAgent");

  logger.agentStart("Contact Agent", sponsor.campaignId, { sponsorName: sponsor.name });

  // ── Try n8n first ────────────────────────────────────────────────────────────
  const n8nResult = await callN8nAgent("contact", {
    sponsor,
    prompt: buildContactPrompt(sponsor),
  });

  if (n8nResult) {
    const parsed = parseContactAgentResult(n8nResult);
    logger.info(`[Contact Agent] n8n result for ${sponsor.name}: ${parsed.contactEmail}`);
    return parsed;
  }

  // ── Local fallback: infer from domain ────────────────────────────────────────
  logger.debug(`[Contact Agent] Using domain inference for ${sponsor.name}`);

  const domain   = (sponsor.website || "").replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  const candidates = inferContactEmails(domain);
  const bestEmail  = candidates[0] || "";

  const result = {
    contactEmail:      bestEmail.toLowerCase(),
    contactPage:       domain ? `https://${domain}/contact` : "",
    contactConfidence: bestEmail ? assessConfidence("inferred", bestEmail) : "UNKNOWN",
  };

  logger.info(`[Contact Agent] Inferred contact for ${sponsor.name}: ${result.contactEmail} (${result.contactConfidence})`);
  return result;
};

module.exports = contactAgent;