const AGENT_REGISTRY = {
  planner: {
    name: "Planner Agent",
    envKey: "N8N_AGENT_1_URL",
    description: "Generates campaign strategy, sponsor categories and sponsorship tiers.",
    timeout: 30000,
  },
  discovery: {
    name: "Sponsor Discovery Agent",
    envKey: "N8N_AGENT_2_URL",
    description: "Discovers potential sponsors based on campaign details.",
    timeout: 60000,
  },
  fitScoring: {
    name: "Fit Scoring Agent",
    envKey: "N8N_AGENT_3_URL",
    description: "Scores sponsor-campaign fit with a 0–100 score and reason.",
    timeout: 20000,
  },
  contact: {
    name: "Contact Agent",
    envKey: "N8N_AGENT_4_URL",
    description: "Finds and validates contact emails for discovered sponsors.",
    timeout: 30000,
  },
  proposal: {
    name: "Proposal Agent",
    envKey: "N8N_AGENT_5_URL",
    description: "Generates personalised sponsorship proposals and emails.",
    timeout: 30000,
  },
  email: {
    name: "Email Agent",
    envKey: "N8N_AGENT_6_URL",
    description: "Drafts or sends outreach emails to sponsors.",
    timeout: 20000,
  },
  followUp: {
    name: "Follow-Up Agent",
    envKey: "N8N_AGENT_7_URL",
    description: "Drafts context-aware follow-up emails based on reply classification.",
    timeout: 20000,
  },
  replyClassifier: {
    name: "Reply Classifier Agent",
    envKey: "N8N_AGENT_8_URL",
    description: "Classifies sponsor reply emails into categories (INTERESTED, REJECTED, etc.).",
    timeout: 15000,
  },
  crm: {
    name: "CRM Agent",
    envKey: "N8N_AGENT_9_URL",
    description: "Updates sponsor and campaign records based on outreach outcomes.",
    timeout: 15000,
  },
  report: {
    name: "Report Agent",
    envKey: "N8N_AGENT_10_URL",
    description: "Generates executive campaign reports and analytics summaries.",
    timeout: 30000,
  },
};

/**
 * Returns the full webhook URL for an agent, or null if not configured.
 * Each agent now has its own complete URL in the environment (N8N_AGENT_X_URL),
 * since each runs on a separate n8n cloud account with a unique UUID-based URL.
 *
 * @param {string} agentKey - key from AGENT_REGISTRY
 * @returns {string|null}
 */
const getWebhookUrl = (agentKey) => {
  const agent = AGENT_REGISTRY[agentKey];
  if (!agent) return null;

  const env = typeof globalThis !== "undefined" && globalThis.process ? globalThis.process.env : {};
  const url = (env[agent.envKey] || "").trim();
  return url || null;
};

/**
 * Returns a summary of which agents have n8n configured vs. using local fallback.
 */
const getAgentStatus = () => {
  return Object.entries(AGENT_REGISTRY).map(([key, agent]) => ({
    key,
    name: agent.name,
    description: agent.description,
    n8nConfigured: !!getWebhookUrl(key),
    envKey: agent.envKey,
    webhookUrl: getWebhookUrl(key) || null,
  }));
};

module.exports = { AGENT_REGISTRY, getWebhookUrl, getAgentStatus };