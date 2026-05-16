const Campaign  = require("../models/Campaign");
const Sponsor   = require("../models/Sponsor");
const runAgent  = require("../orchestrator/agentRunner");
const sponsorDiscoveryAgent = require("../agents/sponsorDiscoveryAgent");
const fitScoringAgent       = require("../agents/fitScoringAgent");
const logger    = require("../utils/logger");

const discoverSponsorsJob = async (campaignId = null) => {
  logger.info("[Job] discoverSponsorsJob started", { campaignId });

  const query = campaignId
    ? { _id: campaignId }
    : { status: { $in: ["PLANNING", "DISCOVERING_SPONSORS"] } };

  const campaigns = await Campaign.find(query);

  if (campaigns.length === 0) {
    logger.info("[Job] discoverSponsorsJob: no eligible campaigns");
    return { processed: 0 };
  }

  let totalSponsors = 0;

  for (const campaign of campaigns) {
    try {
      campaign.status = "DISCOVERING_SPONSORS";
      await campaign.save();

      const discovered = await runAgent({
        campaignId:  campaign._id,
        agentName:   "Sponsor Discovery Agent",
        input:       campaign.toObject(),
        handler:     sponsorDiscoveryAgent,
      });

      for (const raw of discovered) {
        const existing = await Sponsor.findOne({ campaignId: campaign._id, name: raw.name });
        if (existing) continue; // Skip duplicates

        const scoreResult = await runAgent({
          campaignId: campaign._id,
          agentName:  "Fit Scoring Agent",
          input:      { sponsor: raw, campaign: campaign.toObject() },
          handler:    fitScoringAgent,
        });

        await Sponsor.create({
          campaignId:        campaign._id,
          name:              raw.name,
          website:           raw.website,
          category:          raw.category,
          location:          raw.location,
          contactEmail:      raw.contactEmail,
          contactConfidence: raw.contactConfidence || "UNKNOWN",
          sourceUrl:         raw.sourceUrl,
          fitScore:          scoreResult.fitScore,
          fitReason:         scoreResult.fitReason,
          status:            "FIT_SCORED",
        });

        totalSponsors++;
      }

      campaign.status = "GENERATING_PROPOSALS";
      await campaign.save();

      logger.info(`[Job] discoverSponsorsJob: ${discovered.length} sponsors for "${campaign.eventName}"`);
    } catch (err) {
      logger.error(`[Job] discoverSponsorsJob failed for campaign ${campaign._id}: ${err.message}`);
    }
  }

  logger.info(`[Job] discoverSponsorsJob complete. Total sponsors added: ${totalSponsors}`);
  return { processed: campaigns.length, sponsorsAdded: totalSponsors };
};

module.exports = discoverSponsorsJob;