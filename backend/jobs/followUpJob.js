const Sponsor  = require("../models/Sponsor");
const Campaign = require("../models/Campaign");
const EmailLog = require("../models/EmailLog");
const runAgent = require("../orchestrator/agentRunner");
const followUpAgent = require("../agents/followUpAgent");
const { events: webhookEvents } = require("../services/webhookService");
const logger   = require("../utils/logger");

const followUpJob = async (campaignId = null) => {
  logger.info("[Job] followUpJob started", { campaignId });

  const now = new Date();

  const query = {
    status:        { $in: ["CONTACTED", "FOLLOW_UP_DUE", "NO_RESPONSE"] },
    nextFollowUpAt:{ $lte: now },
  };
  if (campaignId) query.campaignId = campaignId;

  const sponsors = await Sponsor.find(query);

  if (sponsors.length === 0) {
    logger.info("[Job] followUpJob: no follow-ups due");
    return { processed: 0 };
  }

  let sent = 0;

  for (const sponsor of sponsors) {
    try {
      const campaign = await Campaign.findById(sponsor.campaignId);
      if (!campaign || !sponsor.contactEmail) continue;

      const mockClassification = {
        category:   "FOLLOW_UP_DUE",
        confidence: 75,
        nextAction: "Check in with the sponsor after initial outreach.",
      };

      const result = await runAgent({
        campaignId: campaign._id,
        sponsorId:  sponsor._id,
        agentName:  "Follow-Up Agent",
        input: {
          sponsor:         sponsor.toObject(),
          campaign:        campaign.toObject(),
          classification:  mockClassification,
          originalMessage: "",
        },
        handler: followUpAgent,
      });

      await EmailLog.create({
        campaignId:        campaign._id,
        sponsorId:         sponsor._id,
        to:                sponsor.contactEmail,
        subject:           result.subject,
        body:              result.body,
        type:              "FOLLOW_UP",
        status:            "SENT",
        providerMessageId: `followup_${Date.now()}`,
        sentAt:            new Date(),
      });

      // Schedule next follow-up 4 days out
      const nextFollowUp = new Date();
      nextFollowUp.setDate(nextFollowUp.getDate() + 4);
      sponsor.nextFollowUpAt  = nextFollowUp;
      sponsor.lastContactedAt = new Date();
      if (sponsor.status === "CONTACTED") sponsor.status = "NO_RESPONSE";
      await sponsor.save();

      await webhookEvents.followUpDue(sponsor, campaign);
      sent++;
    } catch (err) {
      logger.error(`[Job] followUpJob: failed for sponsor ${sponsor._id}: ${err.message}`);
    }
  }

  logger.info(`[Job] followUpJob complete. Sent: ${sent}`);
  return { processed: sponsors.length, sent };
};

module.exports = followUpJob;