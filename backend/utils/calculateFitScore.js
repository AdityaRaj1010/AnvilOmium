const keywordOverlapScore = (sponsorText, campaignText) => {
  const sponsorWords  = new Set(sponsorText.toLowerCase().match(/\b\w{4,}\b/g) || []);
  const campaignWords = new Set(campaignText.toLowerCase().match(/\b\w{4,}\b/g) || []);
  if (sponsorWords.size === 0) return 0;
  let matches = 0;
  for (const word of sponsorWords) {
    if (campaignWords.has(word)) matches++;
  }
  return matches / sponsorWords.size;
};

/**
 * Category-based scoring rules.
 * Returns a score boost (positive or negative) and a reason string.
 */
const CATEGORY_RULES = [
  {
    keywords: ["edtech", "coding", "developer", "engineer", "tech", "software"],
    score: 22,
    reason: "Strong EdTech/dev audience alignment.",
  },
  {
    keywords: ["fintech", "startup", "saas", "vc", "investment", "angel"],
    score: 15,
    reason: "Relevant to startup and entrepreneurship audience.",
  },
  {
    keywords: ["cafe", "coffee", "food", "restaurant", "beverage"],
    score: 12,
    reason: "Can support food and refreshment sponsorship needs.",
  },
  {
    keywords: ["coworking", "workspace", "incubator", "accelerator"],
    score: 10,
    reason: "Relevant to student community and event venue.",
  },
  {
    keywords: ["bank", "nbfc", "insurance", "demat"],
    score: 8,
    reason: "Financial brand visibility among young adults.",
  },
  {
    keywords: ["print", "vendor", "supply", "stationery"],
    score: 6,
    reason: "Logistics/print sponsorship support.",
  },
];

/**
 * Main fit scoring function.
 *
 * @param {object} sponsor - { name, category, location, contactConfidence, website }
 * @param {object} campaign - { audienceType, description, needs, location }
 * @returns {{ fitScore: number, fitReason: string }}
 */
const calculateFitScore = (sponsor, campaign) => {
  let score   = 55; // Base score — all real sponsors have some relevance
  const reasons = [];

  const sponsorText  = `${sponsor.name} ${sponsor.category} ${sponsor.location} ${sponsor.website || ""}`.toLowerCase();
  const campaignText = `${campaign.audienceType} ${campaign.description} ${(campaign.needs || []).join(" ")}`.toLowerCase();

  // ── Category keyword rules ──────────────────────────────────────────────────
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((kw) => sponsorText.includes(kw))) {
      score += rule.score;
      reasons.push(rule.reason);
      break; // Only apply the highest-matched rule
    }
  }

  // ── Keyword overlap bonus ───────────────────────────────────────────────────
  const overlap = keywordOverlapScore(sponsorText, campaignText);
  if (overlap > 0.3) {
    score += 8;
    reasons.push("High keyword overlap with campaign context.");
  } else if (overlap > 0.1) {
    score += 4;
    reasons.push("Moderate keyword relevance to campaign.");
  }

  // ── Location match ──────────────────────────────────────────────────────────
  if (
    sponsor.location &&
    campaign.location &&
    sponsor.location.toLowerCase().includes(campaign.location.toLowerCase().split(",")[0])
  ) {
    score += 8;
    reasons.push("Location match — local sponsor improves community relevance.");
  }

  // ── Contact confidence modifier ─────────────────────────────────────────────
  if (sponsor.contactConfidence === "HIGH") {
    score += 5;
    reasons.push("High-confidence contact available for outreach.");
  } else if (sponsor.contactConfidence === "LOW") {
    score -= 5;
    reasons.push("Contact confidence is low — manual verification recommended.");
  } else if (sponsor.contactConfidence === "UNKNOWN") {
    score -= 3;
    reasons.push("Contact not yet verified.");
  }

  // Clamp to valid range
  score = Math.max(0, Math.min(score, 100));

  return {
    fitScore: Math.round(score),
    fitReason: reasons.length > 0
      ? reasons.join(" ")
      : "General sponsorship fit based on campaign and audience context.",
  };
};

module.exports = { calculateFitScore, keywordOverlapScore };