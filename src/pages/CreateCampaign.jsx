import { motion } from "framer-motion";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useFundStore } from "../store/index.js";

export default function CreateCampaign() {
  const navigate = useNavigate();
  const createCampaign = useFundStore((s) => s.createCampaign);
  const startCampaign = useFundStore((s) => s.startCampaign);
  const loading = useFundStore((s) => s.loading);
  const storeError = useFundStore((s) => s.error);

  // Field names match the backend Campaign model exactly
  const [campaign, setCampaign] = useState({
    orgName: "",
    eventName: "",
    category: "",
    fundingGoal: "",
    audienceSize: "",
    audienceType: "",
    location: "",
    eventDate: "",
    description: "",
    needs: "",
  });

  const [created, setCreated] = useState(null); // holds created campaign obj
  const [error, setError] = useState(null);
  const [autoStart, setAutoStart] = useState(false);

  const handleChange = (e) => {
    setCampaign({ ...campaign, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      const payload = {
        ...campaign,
        fundingGoal: Number(campaign.fundingGoal) || 0,
        audienceSize: Number(campaign.audienceSize) || 0,
        needs: campaign.needs
          ? campaign.needs.split(",").map((n) => n.trim()).filter(Boolean)
          : [],
      };

      const newCampaign = await createCampaign(payload);
      setCreated(newCampaign);

      if (autoStart) {
        await startCampaign(newCampaign._id);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  if (created) {
    return (
      <div className="min-h-screen bg-black text-white p-10 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white/5 border border-green-500/30 rounded-3xl p-10 max-w-lg text-center"
        >
          <div className="text-5xl mb-6">✅</div>
          <h2 className="text-3xl font-black mb-4">Campaign Created!</h2>
          <p className="text-zinc-400 mb-2">
            <span className="text-white font-bold">{created.eventName}</span> by{" "}
            {created.orgName}
          </p>
          <p className="text-zinc-500 text-sm mb-8">
            {autoStart
              ? "AI agents have been dispatched to begin fundraising."
              : "You can start AI agents from the Dashboard."}
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => navigate("/dashboard")}
              className="px-6 py-3 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold"
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => navigate("/pipeline")}
              className="px-6 py-3 rounded-2xl border border-white/10 hover:border-cyan-500/50"
            >
              View Pipeline
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-white p-10">
      <div className="max-w-3xl mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/5 border border-white/10 rounded-3xl p-8"
        >
          <h1 className="text-5xl font-black mb-4">Create AI Campaign</h1>
          <p className="text-zinc-500 mb-10">
            Launch an autonomous fundraising campaign powered by AI agents.
          </p>

          {(error || storeError) && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 bg-red-500/10 border border-red-500/30 text-red-400 rounded-2xl p-4"
            >
              ⚠️ {error || storeError}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block mb-2 text-zinc-400">Organization Name *</label>
                <input
                  type="text"
                  name="orgName"
                  value={campaign.orgName}
                  onChange={handleChange}
                  placeholder="Acme Labs"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block mb-2 text-zinc-400">Event / Campaign Name *</label>
                <input
                  type="text"
                  name="eventName"
                  value={campaign.eventName}
                  onChange={handleChange}
                  placeholder="AI Startup Summit 2026"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block mb-2 text-zinc-400">Category *</label>
                <select
                  name="category"
                  value={campaign.category}
                  onChange={handleChange}
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                >
                  <option value="">Select Category</option>
                  <option value="Hackathon">Hackathon</option>
                  <option value="Startup">Startup</option>
                  <option value="NGO">NGO</option>
                  <option value="Developer Community">Developer Community</option>
                  <option value="University Club">University Club</option>
                  <option value="Conference">Conference</option>
                </select>
              </div>

              <div>
                <label className="block mb-2 text-zinc-400">Funding Goal ($) *</label>
                <input
                  type="number"
                  name="fundingGoal"
                  value={campaign.fundingGoal}
                  onChange={handleChange}
                  placeholder="50000"
                  required
                  min="0"
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block mb-2 text-zinc-400">Audience Size *</label>
                <input
                  type="number"
                  name="audienceSize"
                  value={campaign.audienceSize}
                  onChange={handleChange}
                  placeholder="500"
                  required
                  min="1"
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block mb-2 text-zinc-400">Audience Type *</label>
                <input
                  type="text"
                  name="audienceType"
                  value={campaign.audienceType}
                  onChange={handleChange}
                  placeholder="Developers, Students, Founders"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-6">
              <div>
                <label className="block mb-2 text-zinc-400">Location *</label>
                <input
                  type="text"
                  name="location"
                  value={campaign.location}
                  onChange={handleChange}
                  placeholder="Bangalore, India"
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="block mb-2 text-zinc-400">Event Date *</label>
                <input
                  type="date"
                  name="eventDate"
                  value={campaign.eventDate}
                  onChange={handleChange}
                  required
                  className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div>
              <label className="block mb-2 text-zinc-400">Campaign Description *</label>
              <textarea
                rows="4"
                name="description"
                value={campaign.description}
                onChange={handleChange}
                placeholder="Describe your campaign goals, vision, and impact..."
                required
                className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
              />
            </div>

            <div>
              <label className="block mb-2 text-zinc-400">
                Needs / Sponsorship Categories{" "}
                <span className="text-zinc-600 text-xs">(comma-separated)</span>
              </label>
              <input
                type="text"
                name="needs"
                value={campaign.needs}
                onChange={handleChange}
                placeholder="Cloud Credits, Cash, Hardware, Swag"
                className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 outline-none focus:border-cyan-400"
              />
            </div>

            <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-2xl p-4">
              <input
                id="autoStart"
                type="checkbox"
                checked={autoStart}
                onChange={(e) => setAutoStart(e.target.checked)}
                className="w-5 h-5 accent-cyan-400"
              />
              <label htmlFor="autoStart" className="text-zinc-300 cursor-pointer">
                🤖 Immediately start AI agents after creation
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-black font-bold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Launching…" : "Launch AI Campaign"}
            </button>
          </form>
        </motion.div>
      </div>
    </div>
  );
}
