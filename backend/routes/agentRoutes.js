const express = require("express");
const {
  listAgents,
  pingAgents,
  runAgent,
  runJob,
  handleN8nCallback,
} = require("../controllers/agentController");

const { agentRateLimit } = require("../middleware/validateRequest");

const router = express.Router();

// GET /api/agents — List all 10 agents with n8n config status
router.get("/", listAgents);

// POST /api/agents/ping — Ping all configured n8n webhooks
router.post("/ping", pingAgents);

// POST /api/agents/jobs/run — Manually trigger a background job
router.post("/jobs/run", agentRateLimit(5), runJob);

// POST /api/agents/n8n/callback — n8n pushes async results back here
router.post("/n8n/callback", handleN8nCallback);

// POST /api/agents/:key/run — Manually trigger a named n8n agent
router.post("/:key/run", agentRateLimit(10), runAgent);

module.exports = router;