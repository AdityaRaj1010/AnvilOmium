const Sponsor  = require("../models/Sponsor");
const Campaign = require("../models/Campaign");
const AgentRun = require("../models/AgentRun");
const { callN8nAgent, triggerN8nWorkflow } = require("../services/llmService");
const { events: webhookEvents } = require("../services/webhookService");
const logger = require("../utils/logger");

/**
 * Update a sponsor's status and relevant timestamps.
 *
 * @param {string} sponsorId
 * @param {object} updates - { status, notes, nextFollowUpAt, lastContactedAt, ... }
 * @returns {Promise<object>} Updated sponsor
 */
const updateSponsorRecord = async (sponsorId, updates) => {
  const sponsor = await Sponsor.findById(sponsorId);
  if (!sponsor) throw new Error(`Sponsor ${sponsorId} not found`);

  const allowed = ["status", "notes", "nextFollowUpAt", "lastContactedAt",
                   "contactEmail", "contactPage", "contactConfidence",
                   "fitScore", "fitReason"];

  for (const key of allowed) {
    if (updates[key] !== undefined) sponsor[key] = updates[key];
  }

  await sponsor.save();
  logger.info(`[CRM Agent] Sponsor updated: ${sponsor.name} → ${updates.status || "no status change"}`);
  return sponsor;
};

/**
 * Handle a reply classification outcome — update sponsor status and trigger notifications.
 *
 * @param {object} params
 * @param {string} params.sponsorId
 * @param {object} params.classification - Result from replyClassifierAgent
 * @param {object} params.campaign
 */
const handleReplyOutcome = async ({ sponsorId, classification, campaign }) => {
  const STATUS_MAP = {
    INTERESTED:        "INTERESTED",
    MEETING_REQUESTED: "NEGOTIATION",
    REJECTED:          "REJECTED",
    WRONG_CONTACT:     "REPLIED",
    FOLLOW_UP_DUE:     "FOLLOW_UP_DUE",
    NEEDS_MORE_INFO:   "REPLIED",
  };

  const newStatus = STATUS_MAP[classification.category] || "REPLIED";

  const updates = { status: newStatus };

  if (classification.category === "FOLLOW_UP_DUE") {
    const followUpDate = new Date();
    followUpDate.setDate(followUpDate.getDate() + 3);
    updates.nextFollowUpAt = followUpDate;
  }

  const sponsor = await updateSponsorRecord(sponsorId, updates);

  // Fire outgoing webhooks
  if (newStatus === "INTERESTED")  await webhookEvents.sponsorInterested(sponsor);
  if (newStatus === "REJECTED")    await webhookEvents.sponsorRejected(sponsor);
  if (newStatus === "FOLLOW_UP_DUE") await webhookEvents.followUpDue(sponsor, campaign);

  // Trigger n8n CRM sync asynchronously (fire-and-forget)
  await triggerN8nWorkflow("crm", {
    event: "REPLY_PROCESSED",
    sponsor: sponsor.toObject(),
    campaign,
    classification,
    newStatus,
  });

  return sponsor;
};

/**
 * Main CRM agent function — processes a CRM action request.
 *
 * @param {object} input
 * @param {string} input.action - "UPDATE_SPONSOR" | "HANDLE_REPLY" | "SYNC_CAMPAIGN"
 * @param {object} input.data - Action-specific data
 */
const crmAgent = async (input) => {
  if (!input || !input.action) throw new Error("CRM Agent: action is required");

  logger.agentStart("CRM Agent", input.data?.campaignId, { action: input.action });

  // Try n8n CRM sync for external CRM integrations
  const n8nResult = await callN8nAgent("crm", input);

  switch (input.action) {
    case "UPDATE_SPONSOR": {
      const { sponsorId, updates } = input.data;
      return updateSponsorRecord(sponsorId, updates);
    }

    case "HANDLE_REPLY": {
      const { sponsorId, classification, campaign } = input.data;
      return handleReplyOutcome({ sponsorId, classification, campaign });
    }

    case "SYNC_CAMPAIGN": {
      const { campaignId } = input.data;
      const campaign = await Campaign.findById(campaignId);
      if (!campaign) throw new Error(`Campaign ${campaignId} not found`);
      // n8n handles the actual external CRM sync; local action just confirms
      return { synced: true, campaignId, n8nHandled: !!n8nResult };
    }

    default:
      throw new Error(`CRM Agent: unknown action "${input.action}"`);
  }
};

module.exports = crmAgent;