import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useFundStore } from "../store/index.js";
import api from "../services/api.js";

// Seed traces shown before/alongside live data
const SEED_TRACES = [
  { agent: "SponsorHunter", action: "Scanning sponsor database", status: "success", time: "18:42:01" },
  { agent: "FitScorer", action: "Calculated Stripe match score: 92%", status: "success", time: "18:42:04" },
  { agent: "ProposalWriter", action: "Generated personalized proposal draft", status: "running", time: "18:42:09" },
  { agent: "OutreachAgent", action: "Queued email follow-up sequence", status: "pending", time: "18:42:14" },
  { agent: "RecoveryAgent", action: "Checkpoint saved for workflow recovery", status: "success", time: "18:42:18" },
];

const STATUS_STYLE = {
  success: "bg-green-500/20 text-green-400",
  running: "bg-cyan-500/20 text-cyan-400",
  pending: "bg-yellow-500/20 text-yellow-400",
  failed: "bg-red-500/20 text-red-400",
  RUNNING: "bg-cyan-500/20 text-cyan-400",
  SUCCESS: "bg-green-500/20 text-green-400",
  FAILED: "bg-red-500/20 text-red-400",
  QUEUED: "bg-yellow-500/20 text-yellow-400",
};

const AGENT_JOBS = [
  { label: "Discover Sponsors", job: "discoverSponsors" },
  { label: "Score Sponsors", job: "scoreSponsors" },
  { label: "Generate Proposals", job: "generateProposals" },
  { label: "Send Emails", job: "sendEmails" },
  { label: "Follow Up", job: "followUp" },
];

export default function Traces() {
  const storeTraces = useFundStore((s) => s.traces);
  const addTrace = useFundStore((s) => s.addTrace);
  const runAgentJob = useFundStore((s) => s.runAgentJob);
  const activeCampaignId = useFundStore((s) => s.activeCampaignId);
  const fetchAgents = useFundStore((s) => s.fetchAgents);
  const agents = useFundStore((s) => s.agents);

  const [runningJob, setRunningJob] = useState(null);
  const [agentRuns, setAgentRuns] = useState([]);

  useEffect(() => {
    fetchAgents();
    // Optionally poll agent runs from backend if an endpoint existed
  }, []);

  // Combine backend agent runs + store traces + seeds
  const allTraces = [
    ...storeTraces,
    ...agentRuns.map((r) => ({
      agent: r.agentName,
      action: r.output ? JSON.stringify(r.output).slice(0, 80) : `${r.agentName} completed`,
      status: (r.status || "").toLowerCase(),
      time: r.startedAt ? new Date(r.startedAt).toLocaleTimeString() : "--",
    })),
    ...SEED_TRACES,
  ];

  const handleRunJob = async (job) => {
    setRunningJob(job);
    try {
      await runAgentJob(job, activeCampaignId);
    } finally {
      setRunningJob(null);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-10">
      <div className="mb-12">
        <h1 className="text-5xl font-black">Agent Execution Traces</h1>
        <p className="text-zinc-500 mt-4">
          Observability layer for autonomous fundraising workflows.
        </p>
      </div>

      {/* Manual job triggers */}
      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 mb-8">
        <h2 className="text-xl font-bold mb-4">Manual Job Triggers</h2>
        <div className="flex flex-wrap gap-3">
          {AGENT_JOBS.map(({ label, job }) => (
            <button
              key={job}
              onClick={() => handleRunJob(job)}
              disabled={runningJob === job}
              className="px-5 py-2 rounded-2xl border border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/10 transition-all disabled:opacity-50 text-sm font-medium"
            >
              {runningJob === job ? (
                <span className="flex items-center gap-2">
                  <div className="w-3 h-3 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin" />
                  Running…
                </span>
              ) : label}
            </button>
          ))}
        </div>
        {!activeCampaignId && (
          <p className="text-zinc-600 text-xs mt-3">
            ⚠ No campaign selected — create a campaign first for targeted job runs.
          </p>
        )}
      </div>

      {/* Live trace timeline */}
      <div className="bg-white/5 border border-white/10 rounded-3xl p-6">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold">Live Workflow Timeline</h2>
          <div className="flex items-center gap-2 text-green-400">
            <div className="w-3 h-3 rounded-full bg-green-400 animate-pulse" />
            LIVE TRACE
          </div>
        </div>

        <div className="space-y-5 max-h-[60vh] overflow-y-auto pr-1">
          {allTraces.map((trace, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, x: -30 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: Math.min(index * 0.05, 0.5) }}
              className="flex items-start gap-5 bg-black/40 border border-white/10 rounded-2xl p-5"
            >
              <div className="text-sm text-zinc-500 w-20 shrink-0">{trace.time}</div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-cyan-400">{trace.agent}</h3>
                <p className="text-zinc-300 mt-1 text-sm truncate">{trace.action}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-xs font-bold shrink-0 ${STATUS_STYLE[trace.status] || "bg-white/10 text-zinc-400"}`}>
                {trace.status}
              </span>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Agent configuration panel */}
      {agents.length > 0 && (
        <div className="mt-8 bg-white/5 border border-white/10 rounded-3xl p-6">
          <h2 className="text-2xl font-bold mb-6">Agent Configuration</h2>
          <div className="grid grid-cols-2 gap-4">
            {agents.map((agent, i) => (
              <div key={i} className="flex items-center justify-between bg-black/40 border border-white/10 rounded-2xl p-4">
                <div>
                  <p className="font-semibold">{agent.name || agent.key}</p>
                  <p className="text-zinc-500 text-xs mt-1">{agent.description || ""}</p>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${agent.n8nConfigured ? "bg-green-500/20 text-green-400" : "bg-zinc-500/20 text-zinc-400"}`}>
                  {agent.n8nConfigured ? "n8n" : "local"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
