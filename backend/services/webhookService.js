const https = require("https");
const http  = require("http");
const logger = require("../utils/logger");

/**
 * Send a POST webhook to an external URL.
 *
 * @param {string} url
 * @param {object} payload
 * @param {number} timeoutMs
 * @returns {Promise<{success: boolean, statusCode?: number, error?: string}>}
 */
const sendWebhook = async (url, payload, timeoutMs = 10000) => {
  if (!url) return { success: false, error: "No URL provided" };

  return new Promise((resolve) => {
    try {
      const body   = JSON.stringify(payload);
      const parsed = new URL(url);
      const isHttps = parsed.protocol === "https:";
      const lib    = isHttps ? https : http;

      const options = {
        hostname: parsed.hostname,
        port: parsed.port || (isHttps ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "User-Agent": "FundForge-Webhook/1.0",
        },
      };

      const req = lib.request(options, (res) => {
        res.resume(); // drain response
        resolve({ success: res.statusCode < 400, statusCode: res.statusCode });
      });

      req.setTimeout(timeoutMs, () => {
        req.destroy();
        resolve({ success: false, error: "Timeout" });
      });

      req.on("error", (err) => resolve({ success: false, error: err.message }));
      req.write(body);
      req.end();
    } catch (err) {
      resolve({ success: false, error: err.message });
    }
  });
};

// ─── Standard campaign event payloads ────────────────────────────────────────

const notify = async (eventType, data) => {
  const webhookUrl = process.env.OUTGOING_WEBHOOK_URL;
  if (!webhookUrl) return;

  const payload = {
    event: eventType,
    timestamp: new Date().toISOString(),
    source: "fundforge-backend",
    data,
  };

  const result = await sendWebhook(webhookUrl, payload);
  if (result.success) {
    logger.info(`[Webhook] ${eventType} delivered`, { url: webhookUrl });
  } else {
    logger.warn(`[Webhook] ${eventType} failed: ${result.error || result.statusCode}`, { url: webhookUrl });
  }
};

/**
 * Pre-built event notifiers for common campaign lifecycle events.
 */
const events = {
  campaignStarted:    (campaign)           => notify("CAMPAIGN_STARTED",    { campaignId: campaign._id, eventName: campaign.eventName }),
  campaignCompleted:  (campaign)           => notify("CAMPAIGN_COMPLETED",   { campaignId: campaign._id }),
  sponsorDiscovered:  (sponsor, campaign)  => notify("SPONSOR_DISCOVERED",  { sponsorId: sponsor._id,  name: sponsor.name, campaignId: campaign._id }),
  proposalGenerated:  (proposal, sponsor)  => notify("PROPOSAL_GENERATED",  { proposalId: proposal._id, sponsorName: sponsor.name }),
  emailSent:          (emailLog)           => notify("EMAIL_SENT",           { emailId: emailLog._id,   to: emailLog.to }),
  sponsorReplied:     (sponsor, category)  => notify("SPONSOR_REPLIED",     { sponsorId: sponsor._id,  name: sponsor.name, category }),
  sponsorInterested:  (sponsor)            => notify("SPONSOR_INTERESTED",  { sponsorId: sponsor._id,  name: sponsor.name }),
  sponsorRejected:    (sponsor)            => notify("SPONSOR_REJECTED",    { sponsorId: sponsor._id,  name: sponsor.name }),
  followUpDue:        (sponsor, campaign)  => notify("FOLLOWUP_DUE",        { sponsorId: sponsor._id,  campaignId: campaign._id }),
};

module.exports = { sendWebhook, events };