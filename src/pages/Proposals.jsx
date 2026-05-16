import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { useFundStore } from "../store/index.js";

// Fallback demo proposals if backend has none
const DEMO_PROPOSALS = [
  { _id: "demo1", sponsorName: "NVIDIA", title: "AI Innovation Sponsorship", proposedAmount: 25000, status: "GENERATED", fitScore: 94 },
  { _id: "demo2", sponsorName: "GitHub", title: "Developer Community Grant", proposedAmount: 40000, status: "READY", fitScore: 89 },
  { _id: "demo3", sponsorName: "Stripe", title: "Fintech Education Partnership", proposedAmount: 15000, status: "EDITING", fitScore: 92 },
];

const STATUS_COLORS = {
  GENERATED: "bg-blue-500/20 text-blue-400",
  READY: "bg-green-500/20 text-green-400",
  EDITING: "bg-yellow-500/20 text-yellow-400",
  SENT: "bg-purple-500/20 text-purple-400",
  ACCEPTED: "bg-cyan-500/20 text-cyan-400",
  REJECTED: "bg-red-500/20 text-red-400",
};

export default function Proposals() {
  const fetchProposals = useFundStore((s) => s.fetchProposals);
  const sendProposal = useFundStore((s) => s.sendProposal);
  const proposals = useFundStore((s) => s.proposals);
  const loading = useFundStore((s) => s.loading);

  const [selectedProposal, setSelectedProposal] = useState(null);
  const [sentProposal, setSentProposal] = useState(null);
  const [sendingId, setSendingId] = useState(null);

  useEffect(() => {
    fetchProposals();
  }, []);

  const displayProposals = proposals.length > 0 ? proposals : DEMO_PROPOSALS;
  const isDemo = proposals.length === 0;

  const handleSend = async (proposal) => {
    if (isDemo) {
      setSentProposal(proposal.sponsorName);
      setSelectedProposal(null);
      return;
    }
    setSendingId(proposal._id);
    try {
      await sendProposal(proposal._id);
      setSentProposal(proposal.sponsorName);
      setSelectedProposal(null);
    } catch (err) {
      console.error("Failed to send proposal:", err);
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-black text-white p-10">
      <div className="mb-12 flex items-start justify-between">
        <div>
          <h1 className="text-5xl font-black">AI Proposal Studio</h1>
          <p className="text-zinc-500 mt-4">Generate, personalize, and track sponsor proposals.</p>
        </div>
        {isDemo && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 rounded-2xl px-4 py-2 text-sm">
            📋 Showing demo data — run a campaign to generate real proposals
          </div>
        )}
      </div>

      {sentProposal && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 bg-green-500/10 border border-green-500/30 text-green-400 rounded-2xl p-4"
        >
          ✅ Proposal sent successfully to {sentProposal}
        </motion.div>
      )}

      {loading && (
        <div className="flex items-center text-zinc-500 mb-8">
          <div className="w-5 h-5 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mr-3" />
          Loading proposals…
        </div>
      )}

      <div className="grid grid-cols-3 gap-6">
        {displayProposals.map((proposal, index) => (
          <motion.div
            key={proposal._id}
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.15 }}
            whileHover={{ scale: 1.03 }}
            className="bg-white/5 border border-white/10 rounded-3xl p-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold">{proposal.sponsorName || proposal.sponsor}</h2>
              <span className="text-cyan-400 font-bold">
                {proposal.proposedAmount
                  ? `$${Number(proposal.proposedAmount).toLocaleString()}`
                  : proposal.amount || "TBD"}
              </span>
            </div>

            <p className="text-zinc-400 mt-4">{proposal.title}</p>

            <div className="mt-6 flex items-center justify-between">
              <span className={`px-3 py-1 rounded-full text-sm ${STATUS_COLORS[proposal.status] || "bg-white/10 text-zinc-400"}`}>
                {proposal.status}
              </span>
              <span className="text-sm text-zinc-500">
                Match: {proposal.fitScore || proposal.match}%
              </span>
            </div>

            <button
              onClick={() => setSelectedProposal(proposal)}
              className="mt-6 w-full py-3 rounded-2xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition-all"
            >
              Preview Proposal
            </button>
          </motion.div>
        ))}
      </div>

      {/* Preview Modal */}
      {selectedProposal && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-6"
          onClick={(e) => e.target === e.currentTarget && setSelectedProposal(null)}
        >
          <div className="bg-zinc-900 border border-white/10 rounded-3xl p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">
                {selectedProposal.sponsorName || selectedProposal.sponsor} Proposal
              </h2>
              <button onClick={() => setSelectedProposal(null)} className="text-zinc-400 hover:text-white">✕</button>
            </div>

            {selectedProposal.content ? (
              <div className="text-zinc-300 whitespace-pre-wrap text-sm leading-relaxed">
                {selectedProposal.content}
              </div>
            ) : (
              <div className="space-y-4 text-zinc-300">
                <p>Dear {selectedProposal.sponsorName || selectedProposal.sponsor} Team,</p>
                <p>We are excited to present a sponsorship partnership opportunity focused on innovation, developer outreach, and community growth.</p>
                <p>Our AI agents identified strong alignment between your organization and our campaign objectives.</p>
                <p>
                  Requested Sponsorship Amount:{" "}
                  <span className="text-cyan-400 font-bold ml-2">
                    {selectedProposal.proposedAmount
                      ? `$${Number(selectedProposal.proposedAmount).toLocaleString()}`
                      : selectedProposal.amount || "TBD"}
                  </span>
                </p>
                <p>
                  AI Match Score:{" "}
                  <span className="text-green-400 font-bold">
                    {selectedProposal.fitScore || selectedProposal.match}%
                  </span>
                </p>
              </div>
            )}

            <button
              onClick={() => handleSend(selectedProposal)}
              disabled={sendingId === selectedProposal._id || selectedProposal.status === "SENT"}
              className="mt-6 px-6 py-3 rounded-2xl bg-cyan-500 text-black font-bold hover:bg-cyan-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {sendingId === selectedProposal._id
                ? "Sending…"
                : selectedProposal.status === "SENT"
                ? "Already Sent"
                : "Send Proposal"}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
