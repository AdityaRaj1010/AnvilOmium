const Campaign    = require("../models/Campaign");
const Sponsor     = require("../models/Sponsor");
const Proposal    = require("../models/Proposal");
const EmailLog    = require("../models/EmailLog");
const AgentRun    = require("../models/AgentRun");
const WebhookEvent = require("../models/WebhookEvent");

const { callN8nAgent }        = require("../services/llmService");
const { buildReportPrompt }   = require("../utils/buildPrompt");
const logger = require("../utils/logger");

/**
 * Build a rule-based executive report (local fallback).
 */
const buildLocalReport = (campaign, metrics) => {
  const conversionRate = metrics.sponsorsFound > 0
    ? ((metrics.interestedReplies + metrics.negotiation + metrics.confirmed) / metrics.sponsorsFound * 100).toFixed(1)
    : 0;

  const executiveSummary =
    `${campaign.eventName} by ${campaign.orgName} has ${metrics.sponsorsFound} potential sponsors identified. ` +
    `${metrics.emailsSent} outreach emails have been sent with a ${conversionRate}% positive response rate. ` +
    `Current pipeline shows ₹${metrics.expectedFunding.toLocaleString("en-IN")} in expected funding.`;

  const keyInsights = [];

  if (metrics.interestedReplies > 0)
    keyInsights.push(`${metrics.interestedReplies} sponsor(s) have shown direct interest — prioritise these.`);
  if (metrics.negotiation > 0)
    keyInsights.push(`${metrics.negotiation} sponsor(s) are in negotiation — schedule calls promptly.`);
  if (metrics.followUpsDue > 0)
    keyInsights.push(`${metrics.followUpsDue} follow-up(s) are due — send them within 24 hours.`);
  if (metrics.rejected > 0)
    keyInsights.push(`${metrics.rejected} sponsor(s) rejected — review and source replacements.`);
  if (metrics.emailsSent === 0 && metrics.emailsDrafted > 0)
    keyInsights.push(`${metrics.emailsDrafted} email(s) are drafted but not yet sent — review and dispatch.`);

  const recommendations = [];
  if (metrics.confirmed < 3)
    recommendations.push("Target at least 3 confirmed sponsors before the event date.");
  if (metrics.sponsorsFound < 10)
    recommendations.push("Run the Sponsor Discovery Agent again to expand the pipeline.");
  if (conversionRate < 15)
    recommendations.push("Review outreach email subject lines and personalisation for better open rates.");

  const riskFlags = [];
  if (metrics.expectedFunding < campaign.fundingGoal * 0.5)
    riskFlags.push(`Funding gap: ₹${(campaign.fundingGoal - metrics.expectedFunding).toLocaleString("en-IN")} below goal.`);
  if (metrics.emailsSent === 0)
    riskFlags.push("No emails sent yet — outreach has not started.");

  return { executiveSummary, keyInsights, recommendations, riskFlags };
};

/**
 * Main report agent.
 *
 * @param {string} campaignId
 * @returns {Promise<object>} Full structured report
 */
const reportAgent = async (campaignId) => {
  if (!campaignId) throw new Error("Campaign ID is required for reportAgent");

  logger.agentStart("Report Agent", campaignId);

  const [campaign, sponsors, proposals, emails, agentRuns, webhooks] = await Promise.all([
    Campaign.findById(campaignId),
    Sponsor.find({ campaignId }),
    Proposal.find({ campaignId }),
    EmailLog.find({ campaignId }),
    AgentRun.find({ campaignId }).sort({ createdAt: -1 }),
    WebhookEvent.find({ campaignId }),
  ]);

  if (!campaign) throw new Error(`Campaign ${campaignId} not found`);

  // ── Compute metrics ──────────────────────────────────────────────────────────
  const metrics = {
    sponsorsFound:    sponsors.length,
    proposalsCreated: proposals.length,
    emailsDrafted:    emails.filter((e) => e.status === "DRAFTED").length,
    emailsSent:       emails.filter((e) => e.status === "SENT").length,
    interestedReplies: sponsors.filter((s) => s.status === "INTERESTED").length,
    negotiation:       sponsors.filter((s) => s.status === "NEGOTIATION").length,
    confirmed:         sponsors.filter((s) => s.status === "CONFIRMED").length,
    rejected:          sponsors.filter((s) => s.status === "REJECTED").length,
    followUpsDue:      sponsors.filter((s) => s.status === "FOLLOW_UP_DUE").length,
    webhookEvents:     webhooks.length,
    expectedFunding:
      sponsors.filter((s) => s.status === "INTERESTED").length  * 10000 +
      sponsors.filter((s) => s.status === "NEGOTIATION").length * 25000 +
      sponsors.filter((s) => s.status === "CONFIRMED").length   * 50000,
  };

  // ── Try n8n for AI narrative ──────────────────────────────────────────────────
  const aiInsights = await callN8nAgent("report", {
    campaign:  campaign.toObject(),
    metrics,
    sponsors:  sponsors.map((s) => ({ name: s.name, status: s.status, fitScore: s.fitScore })),
    prompt:    buildReportPrompt(metrics, campaign),
  });

  const narrative = aiInsights || buildLocalReport(campaign, metrics);

  // ── Top sponsors ──────────────────────────────────────────────────────────────
  const topSponsors = [...sponsors]
    .sort((a, b) => b.fitScore - a.fitScore)
    .slice(0, 5)
    .map((s) => ({ id: s._id, name: s.name, category: s.category, fitScore: s.fitScore, status: s.status }));

  const statusBreakdown = sponsors.reduce((acc, s) => {
    acc[s.status] = (acc[s.status] || 0) + 1;
    return acc;
  }, {});

  const agentSummary = agentRuns.reduce(
    (acc, r) => {
      acc.total++;
      acc[r.status.toLowerCase()]++;
      return acc;
    },
    { total: 0, success: 0, failed: 0, running: 0, pending: 0 }
  );

  logger.info(`[Report Agent] Report generated for ${campaign.eventName}`);

  return {
    generatedAt: new Date().toISOString(),
    campaign: {
      id: campaign._id,
      orgName: campaign.orgName,
      eventName: campaign.eventName,
      status: campaign.status,
      fundingGoal: campaign.fundingGoal,
      eventDate: campaign.eventDate,
    },
    metrics,
    statusBreakdown,
    topSponsors,
    agentSummary,
    ...narrative,
    aiPowered: !!aiInsights,
  };
};

module.exports = reportAgent;