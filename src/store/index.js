/**
 * store/index.js — Global Zustand store.
 * Wires to the backend via api.js; no more hardcoded dummy data.
 */
import { create } from 'zustand';
import api from '../services/api.js';

export const useFundStore = create((set, get) => ({
  // ── State ──────────────────────────────────────────────────────────────────
  campaigns: [],
  activeCampaignId: null,
  sponsors: [],
  proposals: [],
  agents: [],
  traces: [],           // local trace log (from backend agent runs)
  loading: false,
  error: null,

  // Derived dashboard metrics (updated after fetches)
  totalRaised: 0,
  activeCampaigns: 0,

  // ── Actions ────────────────────────────────────────────────────────────────

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  addTrace: (trace) =>
    set((state) => ({ traces: [trace, ...state.traces].slice(0, 50) })),

  // ── Campaigns ──────────────────────────────────────────────────────────────
  fetchCampaigns: async () => {
    set({ loading: true, error: null });
    try {
      const res = await api.campaigns.getAll();
      const campaigns = res.data || [];
      const totalRaised = campaigns.reduce(
        (sum, c) => sum + (c.fundingGoal || 0),
        0
      );
      set({
        campaigns,
        activeCampaigns: campaigns.filter((c) => c.status === 'ACTIVE').length,
        totalRaised,
        loading: false,
      });
      // Auto-select first campaign for pipeline/reports
      if (campaigns.length > 0 && !get().activeCampaignId) {
        set({ activeCampaignId: campaigns[0]._id });
      }
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  createCampaign: async (payload) => {
    set({ loading: true, error: null });
    try {
      const res = await api.campaigns.create(payload);
      set((state) => ({
        campaigns: [res.data, ...state.campaigns],
        activeCampaignId: res.data._id,
        loading: false,
      }));
      return res.data;
    } catch (err) {
      set({ error: err.message, loading: false });
      throw err;
    }
  },

  startCampaign: async (id) => {
    try {
      const res = await api.campaigns.start(id);
      // Refresh campaigns to get updated status
      await get().fetchCampaigns();
      return res;
    } catch (err) {
      set({ error: err.message });
      throw err;
    }
  },

  // ── Sponsors ───────────────────────────────────────────────────────────────
  fetchSponsors: async (campaignId = null) => {
    set({ loading: true, error: null });
    try {
      const res = campaignId
        ? await api.sponsors.getByCampaign(campaignId)
        : await api.sponsors.getAll();
      set({ sponsors: res.data || [], loading: false });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  updateSponsorStatus: async (sponsorId, status) => {
    try {
      await api.sponsors.updateStatus(sponsorId, status);
      set((state) => ({
        sponsors: state.sponsors.map((s) =>
          s._id === sponsorId ? { ...s, status } : s
        ),
      }));
    } catch (err) {
      set({ error: err.message });
    }
  },

  // ── Proposals ──────────────────────────────────────────────────────────────
  fetchProposals: async (campaignId = null) => {
    set({ loading: true, error: null });
    try {
      const res = campaignId
        ? await api.proposals.getByCampaign(campaignId)
        : await api.proposals.getAll();
      set({ proposals: res.data || [], loading: false });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  sendProposal: async (proposalId) => {
    try {
      await api.proposals.send(proposalId);
      set((state) => ({
        proposals: state.proposals.map((p) =>
          p._id === proposalId ? { ...p, status: 'SENT' } : p
        ),
      }));
    } catch (err) {
      set({ error: err.message });
      throw err;
    }
  },

  // ── Agents ─────────────────────────────────────────────────────────────────
  fetchAgents: async () => {
    set({ loading: true, error: null });
    try {
      const res = await api.agents.list();
      set({ agents: res.data || [], loading: false });
    } catch (err) {
      set({ error: err.message, loading: false });
    }
  },

  runAgentJob: async (job, campaignId) => {
    try {
      const res = await api.agents.runJob(job, campaignId);
      get().addTrace({
        agent: job,
        action: `Manual job triggered: ${job}`,
        status: 'success',
        time: new Date().toLocaleTimeString(),
      });
      return res;
    } catch (err) {
      get().addTrace({
        agent: job,
        action: `Job failed: ${err.message}`,
        status: 'failed',
        time: new Date().toLocaleTimeString(),
      });
      set({ error: err.message });
      throw err;
    }
  },
}));
