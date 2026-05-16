const Sponsor  = require("../models/Sponsor");
const Campaign = require("../models/Campaign");
const runAgent = require("../orchestrator/agentRunner");
const fitScoringAgent = require("../agents/fitScoringAgent");
const logger   = require("../utils/logger");

const scoreSponsorsJob = async (campaignId = null) => {
  logger.info("[Job] scoreSponsorsJob started", { campaignId });

  const query = { status: { $in: ["DISCOVERED", "RESEARCHING", "CONTACT_FOUND"] } };
  if (campaignId) query.campaignId = campaignId;

  const sponsors = await Sponsor.find(query).populate("campaignId");

  if (sponsors.length === 0) {
    logger.info("[Job] scoreSponsorsJob: no sponsors to score");
    return { processed: 0 };
  }

  let scored = 0;

  for (const sponsor of sponsors) {
    try {
      const campaign = sponsor.campaignId; // populated
      if (!campaign) continue;

      const result = await runAgent({
        campaignId: campaign._id,
        sponsorId:  sponsor._id,
        agentName:  "Fit Scoring Agent",
        input:      { sponsor: sponsor.toObject(), campaign: campaign.toObject() },
        handler:    fitScoringAgent,
      });

      sponsor.fitScore  = result.fitScore;
      sponsor.fitReason = result.fitReason;
      sponsor.status    = "FIT_SCORED";
      await sponsor.save();
      scored++;
    } catch (err) {
      logger.error(`[Job] scoreSponsorsJob: failed for sponsor ${sponsor._id}: ${err.message}`);
    }
  }

  logger.info(`[Job] scoreSponsorsJob complete. Scored: ${scored}`);
  return { processed: sponsors.length, scored };
};

module.exports = scoreSponsorsJob;