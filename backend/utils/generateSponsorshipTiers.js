const TIER_CONFIG = [
  {
    name: "Bronze",
    portion: 0.08,
    minAmount: 3000,
    benefits: [
      "Logo on event poster",
      "Instagram story mention",
      "Certificate branding",
      "Event programme listing",
    ],
  },
  {
    name: "Silver",
    portion: 0.18,
    minAmount: 8000,
    benefits: [
      "Logo on event poster (prominent)",
      "Dedicated Instagram post",
      "Certificate branding",
      "Sponsor mention during event",
      "Stall/table at venue",
    ],
  },
  {
    name: "Gold",
    portion: 0.35,
    minAmount: 15000,
    benefits: [
      "Premium logo placement (all materials)",
      "2 dedicated social media posts",
      "Sponsor spotlight during event",
      "Exhibition stall at venue",
      "Goody bag insert for attendees",
      "Logo on stage backdrop",
    ],
  },
  {
    name: "Title Sponsor",
    portion: 0.60,
    minAmount: 30000,
    benefits: [
      'Event named "Presented by [Sponsor]"',
      "Title branding on all collateral",
      "Speaking slot (10 minutes)",
      "Premium exhibition stall",
      "Dedicated appreciation reel / reel on Instagram",
      "Product demo opportunity",
      "Access to attendee survey data",
      "Post-event report with reach metrics",
    ],
  },
];

/**
 * Round an amount to the nearest "clean" number.
 * e.g. 7832 → 8000, 12400 → 12500
 */
const roundToClean = (amount) => {
  if (amount < 5000)  return Math.ceil(amount / 500)  * 500;
  if (amount < 20000) return Math.ceil(amount / 1000) * 1000;
  return Math.ceil(amount / 2500) * 2500;
};

/**
 * Generate sponsorship tiers scaled to the campaign's funding goal.
 *
 * @param {number} fundingGoal - Total amount the campaign wants to raise (₹)
 * @param {string} [location]   - Event location (used to customise benefit copy)
 * @returns {Array<{ name, amount, benefits }>}
 */
const generateSponsorshipTiers = (fundingGoal, location = "") => {
  return TIER_CONFIG.map((tier) => ({
    name: tier.name,
    amount: Math.max(tier.minAmount, roundToClean(fundingGoal * tier.portion)),
    benefits: tier.benefits,
  }));
};

/**
 * Suggest a tier for a given sponsor based on their fit score.
 *
 * @param {number} fitScore - 0–100
 * @param {Array<{ name, amount, benefits }>} tiers
 * @returns {{ name, amount, benefits }}
 */
const suggestTierForSponsor = (fitScore, tiers) => {
  if (!tiers || tiers.length === 0) return null;
  if (fitScore >= 85) return tiers[tiers.length - 1]; // Title Sponsor
  if (fitScore >= 70) return tiers[Math.max(0, tiers.length - 2)]; // Gold
  if (fitScore >= 55) return tiers[Math.min(1, tiers.length - 1)]; // Silver
  return tiers[0]; // Bronze
};

module.exports = { generateSponsorshipTiers, suggestTierForSponsor };