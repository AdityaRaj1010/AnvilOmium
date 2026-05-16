/**
 * agents.js — Agent-specific helpers used by the Traces page and store.
 */
import api from './api.js';

export const agentService = {
  /**
   * Fetch all agents with their n8n configuration status.
   * Returns the backend's agent list (10 agents).
   */
  list: () => api.agents.list(),

  /**
   * Ping all configured n8n webhooks and return reachability results.
   */
  ping: () => api.agents.ping(),

  /**
   * Manually trigger a named agent by its key (e.g. "planner", "discovery").
   */
  run: (key, payload = {}) => api.agents.run(key, payload),

  /**
   * Run a background job by name.
   * Valid jobs: discoverSponsors | scoreSponsors | generateProposals | sendEmails | followUp
   */
  runJob: (job, campaignId = null) => api.agents.runJob(job, campaignId),
};

export default agentService;
