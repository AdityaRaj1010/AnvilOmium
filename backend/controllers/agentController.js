const { getAgentStatus }              = require("../config/omium");
const { pingAllAgents, callN8nAgent } = require("../services/llmService");

// ── Fix: removed the erroneous space before "jobs/" ─────────────────────────
const discoverSponsorsJob  = require("../jobs/discoverSponsorsJob");
const scoreSponsorsJob     = require("../jobs/scoreSponsorsJob");
const generateProposalJob  = require("../jobs/generateProposalJob");
const sendEmailJob         = require("../jobs/sendEmailJob");
const followUpJob          = require("../jobs/followUpJob");

const Sponsor  = require("../models/Sponsor");
const Campaign = require("../models/Campaign");
const AgentRun = require("../models/AgentRun");
const logger   = require("../utils/logger");

/**
 * @desc    List all 10 agents with n8n configuration status
 * @route   GET /api/agents
 */
const listAgents = async (req, res, next) => {
  try {
    const agents = getAgentStatus();
    const configured = agents.filter((a) => a.n8nConfigured).length;

    res.status(200).json({
      success: true,
      summary: {
        total: agents.length,
        configured,
        usingLocalFallback: agents.length - configured,
      },
      data: agents,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Ping all configured n8n webhook URLs
 * @route   POST /api/agents/ping
 */
const pingAgents = async (req, res, next) => {
  try {
    const results = await pingAllAgents();
    const reachable = Object.values(results).filter((r) => r.reachable).length;

    res.status(200).json({
      success: true,
      summary: { reachable, unreachable: Object.keys(results).length - reachable },
      data: results,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Manually trigger a specific n8n agent by key
 * @route   POST /api/agents/:key/run
 */
const runAgent = async (req, res, next) => {
  try {
    const { key } = req.params;
    const payload = req.body;

    logger.info(`[Agent API] Manual trigger: ${key}`);
    const result = await callN8nAgent(key, payload);

    if (!result) {
      res.status(503);
      throw new Error(
        `Agent "${key}" is not configured or n8n is unreachable. ` +
        `Check N8N_BASE_URL and N8N_${key.toUpperCase()}_WEBHOOK in your .env.`
      );
    }

    res.status(200).json({ success: true, agent: key, data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Run a background job manually
 * @route   POST /api/agents/jobs/run
 * @body    { job: "discoverSponsors"|"scoreSponsors"|"generateProposals"|"sendEmails"|"followUp", campaignId? }
 */
const runJob = async (req, res, next) => {
  try {
    const { job, campaignId } = req.body;

    const JOB_MAP = {
      discoverSponsors:  discoverSponsorsJob,
      scoreSponsors:     scoreSponsorsJob,
      generateProposals: generateProposalJob,
      sendEmails:        sendEmailJob,
      followUp:          followUpJob,
    };

    const handler = JOB_MAP[job];
    if (!handler) {
      res.status(400);
      throw new Error(`Unknown job "${job}". Valid jobs: ${Object.keys(JOB_MAP).join(", ")}`);
    }

    logger.info(`[Job API] Manual run: ${job}`, { campaignId });
    const result = await handler(campaignId || null);

    res.status(200).json({ success: true, job, data: result });
  } catch (err) {
    next(err);
  }
};

/**
 * @desc    Receive async callbacks from n8n workflows
 * @route   POST /api/agents/n8n/callback
 *
 * n8n workflows POST results back here after async processing.
 * Payload: { agentKey, campaignId, sponsorId?, result, status: "SUCCESS"|"FAILED", error? }
 */
const handleN8nCallback = async (req, res, next) => {
  try {
    const { agentKey, campaignId, sponsorId, result, status, error } = req.body;

    if (!agentKey || !campaignId) {
      res.status(400);
      throw new Error("agentKey and campaignId are required in n8n callback");
    }

    logger.info(`[n8n Callback] ${agentKey} → ${status}`, { campaignId, sponsorId });

    // Find the most recent matching AgentRun and update it
    const agentRun = await AgentRun.findOne({
      campaignId,
      ...(sponsorId ? { sponsorId } : {}),
      agentName: { $regex: agentKey, $options: "i" },
      status:    "RUNNING",
    }).sort({ createdAt: -1 });

    if (agentRun) {
      agentRun.status      = status === "SUCCESS" ? "SUCCESS" : "FAILED";
      agentRun.output      = result || {};
      agentRun.error       = error || "";
      agentRun.completedAt = new Date();
      agentRun.durationMs  = agentRun.startedAt
        ? new Date() - new Date(agentRun.startedAt)
        : 0;
      await agentRun.save();
    }

    // Apply side-effects from n8n result to the Sponsor document
    if (status === "SUCCESS" && result && sponsorId) {
      const updateFields = {};
      if (result.contactEmail)           updateFields.contactEmail      = result.contactEmail;
      if (result.contactPage)            updateFields.contactPage       = result.contactPage;
      if (result.contactConfidence)      updateFields.contactConfidence = result.contactConfidence;
      if (result.fitScore !== undefined) updateFields.fitScore          = result.fitScore;
      if (result.fitReason)              updateFields.fitReason         = result.fitReason;
      if (result.status)                 updateFields.status            = result.status;

      if (Object.keys(updateFields).length > 0) {
        await Sponsor.findByIdAndUpdate(sponsorId, updateFields);
        logger.info(`[n8n Callback] Sponsor ${sponsorId} updated`, { fields: Object.keys(updateFields) });
      }
    }

    res.status(200).json({ success: true, message: "Callback received and processed" });
  } catch (err) {
    next(err);
  }
};

module.exports = { listAgents, pingAgents, runAgent, runJob, handleN8nCallback };
