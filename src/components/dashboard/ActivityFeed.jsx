import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { useFundStore } from "../../store/index.js";
import useSocket from "../../hooks/useSocket.js";
import api from "../../services/api.js";

// Fallback rotating messages when no real traces arrive
const DEMO_LOGS = [
  "SponsorHunter found NVIDIA partnership lead",
  "ProposalWriter generated fintech proposal",
  "OutreachAgent sent outreach email to Stripe",
  "AI matched sponsor with 94% confidence",
  "RecoveryAgent checkpoint saved",
  "Follow-up email scheduled",
  "CRM updated with sponsor response",
  "Proposal optimized for fintech vertical",
];

export default function ActivityFeed() {
  const storeTraces = useFundStore((s) => s.traces);
  const addTrace = useFundStore((s) => s.addTrace);
  const activeCampaignId = useFundStore((s) => s.activeCampaignId);

  // Connect to Socket.IO for real-time traces
  useSocket();

  const [input, setInput] = useState("");
  const [demoIdx, setDemoIdx] = useState(0);

  // Rotate demo logs when no real traces are coming in
  useEffect(() => {
    if (storeTraces.length > 0) return; // real traces: no need for demo
    const interval = setInterval(() => {
      setDemoIdx((prev) => (prev + 1) % DEMO_LOGS.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [storeTraces.length]);

  const handleCommand = async () => {
    if (!input.trim()) return;
    const cmd = input.trim();
    setInput("");

    addTrace({
      agent: "Commander",
      action: `User command: ${cmd}`,
      status: "running",
      time: new Date().toLocaleTimeString(),
    });

    // Try to map common commands to job triggers
    const jobMap = {
      discover: "discoverSponsors",
      score: "scoreSponsors",
      propose: "generateProposals",
      email: "sendEmails",
      follow: "followUp",
    };

    const matchedJob = Object.keys(jobMap).find((k) =>
      cmd.toLowerCase().includes(k)
    );

    if (matchedJob && activeCampaignId) {
      try {
        await api.agents.runJob(jobMap[matchedJob], activeCampaignId);
        addTrace({
          agent: "Commander",
          action: `Job dispatched: ${jobMap[matchedJob]}`,
          status: "success",
          time: new Date().toLocaleTimeString(),
        });
      } catch (err) {
        addTrace({
          agent: "Commander",
          action: `Job failed: ${err.message}`,
          status: "failed",
          time: new Date().toLocaleTimeString(),
        });
      }
    }
  };

  // Display: real traces first, then demo fallback
  const displayLogs =
    storeTraces.length > 0
      ? storeTraces.slice(0, 6).map((t) => `[${t.agent}] ${t.action}`)
      : [DEMO_LOGS[demoIdx], ...DEMO_LOGS.slice(0, 5).filter((_, i) => i !== demoIdx)];

  return (
    <motion.div
      initial={{ opacity: 0, y: 40 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8 }}
      className="bg-white/5 border border-white/10 rounded-3xl p-6 mt-10"
    >
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-3xl font-bold">AI Activity Stream</h2>
        <div className="flex items-center gap-2 text-green-400">
          <div className="w-3 h-3 rounded-full bg-green-400 animate-pulse" />
          {storeTraces.length > 0 ? "LIVE" : "DEMO"}
        </div>
      </div>

      <div className="space-y-4 mb-8 max-h-64 overflow-y-auto">
        {displayLogs.map((log, i) => (
          <motion.div
            key={`${log}-${i}`}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-black/40 border border-white/5 rounded-2xl p-4 text-zinc-300 text-sm"
          >
            {log}
          </motion.div>
        ))}
      </div>

      <div className="flex gap-4">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleCommand()}
          placeholder={
            activeCampaignId
              ? "Ask FundForge AI… (e.g. 'discover sponsors', 'send emails')"
              : "Create a campaign first, then issue commands here"
          }
          className="flex-1 bg-black/40 border border-white/10 rounded-2xl px-5 py-4 outline-none focus:border-cyan-400 text-sm"
        />
        <button
          onClick={handleCommand}
          className="px-6 py-4 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold"
        >
          Execute
        </button>
      </div>
    </motion.div>
  );
}
