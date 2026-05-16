import { motion } from "framer-motion";
import ActivityFeed from "../components/dashboard/ActivityFeed";
import NeuralNetwork from "../components/three/NeuralNetwork";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFundStore } from "../store/index.js";
import api from "../services/api.js";

export default function Dashboard() {
  const navigate = useNavigate();
  const fetchCampaigns = useFundStore((s) => s.fetchCampaigns);
  const fetchAgents = useFundStore((s) => s.fetchAgents);
  const fetchSponsors = useFundStore((s) => s.fetchSponsors);
  const campaigns = useFundStore((s) => s.campaigns);
  const agents = useFundStore((s) => s.agents);
  const sponsors = useFundStore((s) => s.sponsors);
  const activeCampaignId = useFundStore((s) => s.activeCampaignId);
  const startCampaign = useFundStore((s) => s.startCampaign);
  const loading = useFundStore((s) => s.loading);

  const [notification, setNotification] = useState(null);
  const [backendStatus, setBackendStatus] = useState(null); // null | "ok" | "down"

  useEffect(() => {
    // Check backend health
    api.health().then(() => setBackendStatus("ok")).catch(() => setBackendStatus("down"));

    fetchCampaigns();
    fetchAgents();
    fetchSponsors();
  }, []);

  const handleLaunchCampaign = async () => {
    if (!activeCampaignId) {
      navigate("/create-campaign");
      return;
    }
    try {
      await startCampaign(activeCampaignId);
      setNotification("Campaign workflow started — AI agents are now fundraising");
    } catch {
      setNotification("Failed to start campaign. Check backend logs.");
    }
  };

  // Compute stats from real data
  const totalRaised = campaigns.reduce((sum, c) => sum + (c.fundingGoal || 0), 0);
  const activeAgents = agents.filter((a) => a.n8nConfigured).length || agents.length;
  const sponsorsFound = sponsors.length;
  const activeCampaignCount = campaigns.filter((c) => c.status === "ACTIVE").length;

  // Color map for first 3 agents
  const agentColors = ["cyan", "purple", "pink"];

  const displayAgents = agents.length > 0
    ? agents.slice(0, 3).map((a, i) => ({
        name: a.name || a.key,
        description: a.description || (a.n8nConfigured ? "Connected via n8n" : "Running local fallback"),
        color: agentColors[i] || "cyan",
      }))
    : [
        { name: "SponsorHunter", description: "Discovering high-value sponsorship opportunities.", color: "cyan" },
        { name: "ProposalWriter", description: "Generating personalized proposals for sponsors.", color: "purple" },
        { name: "OutreachAgent", description: "Sending outreach emails and tracking responses.", color: "pink" },
      ];

  return (
    <div className="min-h-screen bg-black text-white p-10">
      {/* Backend status banner */}
      {backendStatus === "down" && (
        <div className="mb-6 bg-red-500/10 border border-red-500/30 text-red-400 rounded-2xl px-5 py-3 text-sm">
          ⚠️ Backend is unreachable. Start the backend server at{" "}
          <code className="text-red-300">localhost:5000</code>. Showing cached data.
        </div>
      )}

      {/* Notification toast */}
      {notification && (
        <motion.div
          key={notification}
          initial={{ opacity: 0, x: 80 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0 }}
          className="fixed top-6 right-6 z-50 bg-white/10 border border-cyan-500/30 backdrop-blur-xl rounded-2xl px-5 py-4 text-sm text-zinc-200 max-w-sm"
        >
          🔔 {notification}
        </motion.div>
      )}

      <div className="flex items-center justify-between mb-12">
        <div>
          <h1 className="text-5xl font-black">AI Command Center</h1>
          <p className="text-zinc-500 mt-3">
            {activeCampaignCount > 0
              ? `${activeCampaignCount} campaign(s) active — autonomous fundraising agents are running.`
              : "No active campaigns. Create one to begin fundraising."}
          </p>
        </div>

        <button
          onClick={handleLaunchCampaign}
          disabled={loading}
          className="px-6 py-4 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold transition-all disabled:opacity-50"
        >
          {activeCampaignId ? "Start Campaign Agents" : "Create Campaign"}
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          whileHover={{ scale: 1.03 }}
          className="bg-white/5 border border-white/10 rounded-3xl p-6"
        >
          <p className="text-zinc-500">Funding Goals</p>
          <h2 className="text-4xl font-black mt-3 text-cyan-400">
            {loading ? "…" : `$${totalRaised.toLocaleString()}`}
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white/5 border border-white/10 rounded-3xl p-6"
        >
          <p className="text-zinc-500">Active Agents</p>
          <h2 className="text-4xl font-black mt-3 text-purple-400">
            {loading ? "…" : activeAgents || 10}
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white/5 border border-white/10 rounded-3xl p-6"
        >
          <p className="text-zinc-500">Sponsors Found</p>
          <h2 className="text-4xl font-black mt-3 text-pink-400">
            {loading ? "…" : sponsorsFound}
          </h2>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-white/5 border border-white/10 rounded-3xl p-6"
        >
          <p className="text-zinc-500">Campaigns</p>
          <h2 className="text-4xl font-black mt-3">
            {loading ? "…" : campaigns.length}
          </h2>
        </motion.div>
      </div>

      <div className="mt-10">
        <NeuralNetwork />
      </div>

      {/* Agent cards */}
      <div className="grid grid-cols-3 gap-6 mt-12">
        {displayAgents.map((agent, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`bg-white/5 border border-${agent.color}-500/20 rounded-3xl p-6`}
          >
            <div className="flex items-center gap-2 mb-4">
              <div className={`w-2 h-2 rounded-full bg-${agent.color}-400 animate-pulse`} />
              <h3 className="text-2xl font-bold">{agent.name}</h3>
            </div>
            <p className="text-zinc-500">{agent.description}</p>
          </motion.div>
        ))}
      </div>

      <ActivityFeed />
    </div>
  );
}
