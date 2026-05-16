const Sponsor  = require("../models/Sponsor");
const Proposal = require("../models/Proposal");
const EmailLog = require("../models/EmailLog");
const runAgent = require("../orchestrator/agentRunner");
const emailAgent = require("../agents/emailAgent");
const { events: webhookEvents } = require("../services/webhookService");
const logger   = require("../utils/logger");

const DAILY_SEND_LIMIT = parseInt(process.env.DAILY_EMAIL_LIMIT || "30", 10);

const sendEmailJob = async (campaignId = null) => {
  logger.info("[Job] sendEmailJob started", { campaignId });

  const query = { status: "PROPOSAL_GENERATED" };
  if (campaignId) query.campaignId = campaignId;

  const sponsors = await Sponsor.find(query).populate("campaignId");

  if (sponsors.length === 0) {
    logger.info("[Job] sendEmailJob: no sponsors ready for outreach");
    return { processed: 0 };
  }

  // Check today's sent count
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const todaySentCount = await EmailLog.countDocuments({
    status:  "SENT",
    sentAt:  { $gte: todayStart },
    ...(campaignId ? { campaignId } : {}),
  });

  const canSend = DAILY_SEND_LIMIT - todaySentCount;
  if (canSend <= 0) {
    logger.warn(`[Job] sendEmailJob: daily limit reached (${DAILY_SEND_LIMIT}). Skipping.`);
    return { processed: 0, skipped: sponsors.length, reason: "Daily limit reached" };
  }

  let sent = 0;
  const toProcess = sponsors.slice(0, canSend);

  for (const sponsor of toProcess) {
    try {
      const campaign = sponsor.campaignId;
      if (!campaign || !sponsor.contactEmail) continue;

      const proposal = await Proposal.findOne({ sponsorId: sponsor._id, status: "READY" });
      if (!proposal) continue;

      const result = await runAgent({
        campaignId: campaign._id,
        sponsorId:  sponsor._id,
        agentName:  "Email Outreach Agent",
        input:      { sponsor: sponsor.toObject(), proposal: proposal.toObject(), mode: "SEND" },
        handler:    emailAgent,
      });

      const emailLog = await EmailLog.create({
        campaignId:        campaign._id,
        sponsorId:         sponsor._id,
        proposalId:        proposal._id,
        to:                result.to,
        subject:           result.subject,
        body:              result.body,
        type:              "OUTREACH",
        status:            result.status,
        providerMessageId: result.providerMessageId,
        sentAt:            result.sentAt || new Date(),
      });

      sponsor.status          = "CONTACTED";
      sponsor.lastContactedAt = new Date();
      const followUpDate = new Date();
      followUpDate.setDate(followUpDate.getDate() + 2);
      sponsor.nextFollowUpAt = followUpDate;
      await sponsor.save();

      proposal.status = "SENT";
      await proposal.save();

      await webhookEvents.emailSent(emailLog);
      sent++;
    } catch (err) {
      logger.error(`[Job] sendEmailJob: failed for sponsor ${sponsor._id}: ${err.message}`);
    }
  }

  logger.info(`[Job] sendEmailJob complete. Sent: ${sent}`);
  return { processed: toProcess.length, sent, remaining: sponsors.length - toProcess.length };
};

module.exports = sendEmailJob;