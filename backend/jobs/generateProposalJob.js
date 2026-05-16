const Sponsor  = require("../models/Sponsor");
const Proposal = require("../models/Proposal");
const runAgent = require("../orchestrator/agentRunner");
const proposalAgent = require("../agents/proposalAgent");
const logger   = require("../utils/logger");

const generateProposalJob = async (campaignId = null) => {
  logger.info("[Job] generateProposalJob started", { campaignId });

  const query = { status: "FIT_SCORED" };
  if (campaignId) query.campaignId = campaignId;

  const sponsors = await Sponsor.find(query).populate("campaignId");

  if (sponsors.length === 0) {
    logger.info("[Job] generateProposalJob: no FIT_SCORED sponsors");
    return { processed: 0 };
  }

  let generated = 0;

  for (const sponsor of sponsors) {
    try {
      const campaign = sponsor.campaignId;
      if (!campaign) continue;

      const existing = await Proposal.findOne({ sponsorId: sponsor._id });
      if (existing) {
        sponsor.status = "PROPOSAL_GENERATED";
        await sponsor.save();
        continue;
      }

      const result = await runAgent({
        campaignId: campaign._id,
        sponsorId:  sponsor._id,
        agentName:  "Proposal Agent",
        input:      { campaign: campaign.toObject(), sponsor: sponsor.toObject() },
        handler:    proposalAgent,
      });

      await Proposal.create({
        campaignId:       campaign._id,
        sponsorId:        sponsor._id,
        emailSubject:     result.emailSubject,
        emailBody:        result.emailBody,
        proposalHtml:     result.proposalHtml,
        sponsorshipTiers: result.sponsorshipTiers,
        status:           "READY",
      });

      sponsor.status = "PROPOSAL_GENERATED";
      await sponsor.save();
      generated++;
    } catch (err) {
      logger.error(`[Job] generateProposalJob: failed for sponsor ${sponsor._id}: ${err.message}`);
    }
  }

  logger.info(`[Job] generateProposalJob complete. Generated: ${generated}`);
  return { processed: sponsors.length, generated };
};

module.exports = generateProposalJob;