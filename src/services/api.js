/**
 * api.js — Central API service layer.
 * All requests go through /api (proxied to http://localhost:5000 in dev via vite.config.js).
 */

const BASE_URL = '/api';

async function request(method, path, body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' },
  };
  if (body) opts.body = JSON.stringify(body);

  const res = await fetch(`${BASE_URL}${path}`, opts);
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || `Request failed: ${res.status}`);
  }
  return data;
}

// ── Campaigns ─────────────────────────────────────────────────────────────────
export const api = {
  campaigns: {
    create: (payload) => request('POST', '/campaigns', payload),
    getAll: () => request('GET', '/campaigns'),
    getById: (id) => request('GET', `/campaigns/${id}`),
    update: (id, payload) => request('PATCH', `/campaigns/${id}`, payload),
    delete: (id) => request('DELETE', `/campaigns/${id}`),
    start: (id) => request('POST', `/campaigns/${id}/start`),
    report: (id) => request('GET', `/campaigns/${id}/report`),
  },

  // ── Sponsors ───────────────────────────────────────────────────────────────
  sponsors: {
    create: (payload) => request('POST', '/sponsors', payload),
    getAll: () => request('GET', '/sponsors'),
    getByCampaign: (campaignId) => request('GET', `/sponsors/campaign/${campaignId}`),
    getById: (id) => request('GET', `/sponsors/${id}`),
    update: (id, payload) => request('PATCH', `/sponsors/${id}`, payload),
    updateStatus: (id, status) => request('PATCH', `/sponsors/${id}/status`, { status }),
    delete: (id) => request('DELETE', `/sponsors/${id}`),
  },

  // ── Proposals ─────────────────────────────────────────────────────────────
  proposals: {
    create: (payload) => request('POST', '/proposals', payload),
    getAll: () => request('GET', '/proposals'),
    getByCampaign: (campaignId) => request('GET', `/proposals/campaign/${campaignId}`),
    getById: (id) => request('GET', `/proposals/${id}`),
    send: (id) => request('POST', `/proposals/${id}/send`),
  },

  // ── Emails ────────────────────────────────────────────────────────────────
  emails: {
    getAll: () => request('GET', '/emails'),
    getByCampaign: (campaignId) => request('GET', `/emails/campaign/${campaignId}`),
    send: (payload) => request('POST', '/emails/send', payload),
  },

  // ── Agents ────────────────────────────────────────────────────────────────
  agents: {
    list: () => request('GET', '/agents'),
    ping: () => request('POST', '/agents/ping'),
    run: (key, payload) => request('POST', `/agents/${key}/run`, payload),
    runJob: (job, campaignId) => request('POST', '/agents/jobs/run', { job, campaignId }),
  },

  // ── Reports ───────────────────────────────────────────────────────────────
  reports: {
    getCampaign: (campaignId) => request('GET', `/reports/campaign/${campaignId}`),
    getAgentTimeline: (campaignId) => request('GET', `/reports/campaign/${campaignId}/agents`),
    getPipelineSummary: (campaignId) => request('GET', `/reports/campaign/${campaignId}/pipeline`),
  },

  // ── Health ────────────────────────────────────────────────────────────────
  health: () => request('GET', '/health'),
};

export default api;
