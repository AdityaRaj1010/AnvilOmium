const https = require("https");
const http = require("http");
const { getWebhookUrl, AGENT_REGISTRY } = require("../config/omium");
const logger = require("../utils/logger");

/**
 * Send a POST request to an n8n webhook and return the JSON response.
 *
 * @param {string} url - Full webhook URL
 * @param {object} payload - Data to send
 * @param {number} timeoutMs - Request timeout
 * @returns {Promise<object>} Parsed JSON from n8n
 */
const postToWebhook = (url, payload, timeoutMs = 30000) => {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const parsed = new URL(url);
    const isHttps = parsed.protocol === "https:";
    const lib = isHttps ? https : http;

    const options = {
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        ...(process.env.N8N_API_KEY
          ? { "X-N8N-API-KEY": process.env.N8N_API_KEY }
          : {}),
      },
    };

    const req = lib.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          if (res.statusCode >= 400) {
            reject(new Error(`n8n returned HTTP ${res.statusCode}: ${data}`));
            return;
          }
          resolve(JSON.parse(data));
        } catch (err) {
          reject(new Error(`Failed to parse n8n response: ${data}`));
        }
      });
    });

    req.setTimeout(timeoutMs, () => {
      req.destroy();
      reject(new Error(`n8n webhook timed out after ${timeoutMs}ms`));
    });

    req.on("error", reject);
    req.write(body);
    req.end();
  });
};

/**
 * Call an n8n agent by its registry key.
 *
 * @param {string} agentKey - Key from AGENT_REGISTRY (e.g. "planner", "discovery")
 * @param {object} payload - Data to pass to the n8n workflow
 * @returns {Promise<object|null>} Result from n8n, or null to trigger local fallback
 */
const callN8nAgent = async (agentKey, payload) => {
  const url = getWebhookUrl(agentKey);

  if (!url) {
    logger.n8nFallback(agentKey, "Webhook URL not configured in environment");
    return null;
  }

  const agentMeta = AGENT_REGISTRY[agentKey] || {};
  const timeout = agentMeta.timeout || 30000;
  const start = Date.now();

  try {
    logger.n8nCall(agentMeta.name || agentKey, url);
    const result = await postToWebhook(url, payload, timeout);
    logger.n8nSuccess(agentMeta.name || agentKey, Date.now() - start);
    return result;
  } catch (err) {
    logger.n8nFallback(agentMeta.name || agentKey, err.message);
    return null;
  }
};

/**
 * Trigger an n8n workflow and don't wait for response (fire-and-forget).
 * Useful for async jobs like report generation or CRM syncs.
 *
 * @param {string} agentKey
 * @param {object} payload
 */
const triggerN8nWorkflow = async (agentKey, payload) => {
  const url = getWebhookUrl(agentKey);
  if (!url) return;

  setImmediate(async () => {
    try {
      await postToWebhook(url, payload, 10000);
      logger.info(`[N8N TRIGGER] ${agentKey} workflow triggered`);
    } catch (err) {
      logger.warn(`[N8N TRIGGER] ${agentKey} fire-and-forget failed: ${err.message}`);
    }
  });
};

/**
 * Test connectivity to all configured n8n agent webhooks.
 * Returns a status map: { agentKey: { url, reachable, error } }
 */
const pingAllAgents = async () => {
  const results = {};

  for (const [key, meta] of Object.entries(AGENT_REGISTRY)) {
    const url = getWebhookUrl(key);
    if (!url) {
      results[key] = { url: null, configured: false };
      continue;
    }

    try {
      await postToWebhook(url, { ping: true }, 5000);
      results[key] = { url, configured: true, reachable: true };
    } catch (err) {
      results[key] = { url, configured: true, reachable: false, error: err.message };
    }
  }

  return results;
};

module.exports = { callN8nAgent, triggerN8nWorkflow, pingAllAgents };