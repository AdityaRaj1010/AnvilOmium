import { motion } from "framer-motion";
import { useEffect } from "react";
import SponsorCard from "../components/pipeline/SponsorCard";
import { useFundStore } from "../store/index.js";

// Map backend sponsor status values to pipeline column titles
const COLUMNS = [
  { key: "DISCOVERED",   title: "Lead Found",       color: "border-cyan-500/20" },
  { key: "SCORED",       title: "Fit Scored",        color: "border-blue-500/20" },
  { key: "PROPOSAL_SENT", title: "Proposal Drafted",  color: "border-purple-500/20" },
  { key: "EMAIL_SENT",   title: "Outreach Sent",     color: "border-pink-500/20" },
  { key: "REPLIED",      title: "Replied",           color: "border-green-500/20" },
  { key: "NEGOTIATING",  title: "Negotiating",       color: "border-yellow-500/20" },
];

export default function Pipeline() {
  const fetchSponsors = useFundStore((s) => s.fetchSponsors);
  const sponsors = useFundStore((s) => s.sponsors);
  const loading = useFundStore((s) => s.loading);

  useEffect(() => {
    fetchSponsors();
  }, []);

  // Group sponsors by status
  const grouped = COLUMNS.map((col) => ({
    ...col,
    cards: sponsors.filter((s) => s.status === col.key),
  }));

  // Only show columns with cards, or all if empty (demo view)
  const visibleColumns = sponsors.length > 0
    ? grouped.filter((col) => col.cards.length > 0)
    : COLUMNS.slice(0, 4); // show first 4 as empty placeholders

  // Show demo data if no sponsors yet
  const DEMO_COLUMNS = [
    {
      title: "Lead Found", color: "border-cyan-500/20",
      cards: [
        { _id: "d1", name: "NVIDIA", fitScore: 94, status: "DISCOVERED", fitReason: "Researching sponsor fit" },
        { _id: "d2", name: "Stripe", fitScore: 88, status: "DISCOVERED", fitReason: "Scanning partnership history" },
      ],
    },
    {
      title: "Proposal Drafted", color: "border-purple-500/20",
      cards: [
        { _id: "d3", name: "GitHub", fitScore: 92, status: "PROPOSAL_SENT", fitReason: "Proposal generated" },
      ],
    },
    {
      title: "Outreach Sent", color: "border-pink-500/20",
      cards: [
        { _id: "d4", name: "Vercel", fitScore: 85, status: "EMAIL_SENT", fitReason: "Awaiting response" },
      ],
    },
    {
      title: "Negotiating", color: "border-yellow-500/20",
      cards: [
        { _id: "d5", name: "OpenAI", fitScore: 97, status: "NEGOTIATING", fitReason: "Finalizing sponsorship terms" },
      ],
    },
  ];

  const columns = sponsors.length > 0 ? visibleColumns : DEMO_COLUMNS;

  return (
    <div className="min-h-screen bg-black text-white p-10">
      <div className="mb-12 flex items-start justify-between">
        <div>
          <h1 className="text-5xl font-black">Sponsorship Pipeline</h1>
          <p className="text-zinc-500 mt-4">
            Autonomous fundraising workflow managed by AI agents.
          </p>
        </div>
        {sponsors.length === 0 && !loading && (
          <div className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 rounded-2xl px-4 py-2 text-sm">
            📋 Showing demo data — run a campaign to see real sponsors
          </div>
        )}
      </div>

      {loading && (
        <div className="flex items-center justify-center h-64 text-zinc-500">
          <div className="w-6 h-6 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin mr-3" />
          Loading pipeline…
        </div>
      )}

      {!loading && (
        <div className="flex gap-6 overflow-x-auto pb-4">
          {columns.map((column, index) => (
            <motion.div
              key={column.title}
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`flex-shrink-0 w-72 bg-white/5 border ${column.color} rounded-3xl p-5`}
            >
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold">{column.title}</h2>
                <span className="text-xs bg-white/10 px-3 py-1 rounded-full text-zinc-400">
                  {column.cards.length}
                </span>
              </div>

              <div className="space-y-4">
                {column.cards.map((card, i) => (
                  <SponsorCard
                    key={card._id || i}
                    company={card.name}
                    amount={card.proposedAmount ? `$${card.proposedAmount.toLocaleString()}` : "TBD"}
                    status={card.fitReason || card.status}
                    confidence={card.fitScore || Math.floor(Math.random() * 20) + 75}
                    sponsorId={card._id}
                  />
                ))}
                {column.cards.length === 0 && (
                  <div className="text-center text-zinc-600 text-sm py-8 border-2 border-dashed border-white/5 rounded-2xl">
                    No sponsors here yet
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
