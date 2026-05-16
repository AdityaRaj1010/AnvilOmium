const buildPlannerPrompt = (campaign) => `
You are a sponsorship strategy expert for college events and hackathons in India.

Given the following event details, generate a comprehensive sponsorship strategy:

Event: ${campaign.eventName}
Organisation: ${campaign.orgName}
Location: ${campaign.location}
Audience Size: ${campaign.audienceSize}
Audience Type: ${campaign.audienceType}
Funding Goal: ₹${campaign.fundingGoal}
Event Date: ${new Date(campaign.eventDate).toDateString()}
Needs: ${(campaign.needs || []).join(", ")}
Description: ${campaign.description}

Respond ONLY with a JSON object in this format:
{
  "sponsorCategories": ["EdTech", "Fintech", ...],
  "outreachGoal": 20,
  "expectedPositiveReplies": "3-5",
  "sponsorshipTiers": [
    { "name": "Bronze", "amount": 5000, "benefits": ["..."] },
    { "name": "Silver", "amount": 10000, "benefits": ["..."] },
    { "name": "Gold", "amount": 25000, "benefits": ["..."] },
    { "name": "Title Sponsor", "amount": 50000, "benefits": ["..."] }
  ],
  "notes": "..."
}
`.trim();

/**
 * Prompt for the Sponsor Discovery Agent.
 */
const buildDiscoveryPrompt = (campaign) => `
You are a sponsorship research specialist. Identify 10 suitable companies that could sponsor the following event.

Event: ${campaign.eventName}
Location: ${campaign.location}
Audience: ${campaign.audienceSize}+ ${campaign.audienceType}
Sponsor categories needed: ${(campaign.strategy?.sponsorCategories || []).join(", ")}

For each company, respond ONLY with a JSON array:
[
  {
    "name": "Company Name",
    "website": "https://...",
    "category": "EdTech",
    "location": "Bengaluru",
    "contactEmail": "partnerships@company.com",
    "contactConfidence": "HIGH|MEDIUM|LOW",
    "sourceUrl": "https://..."
  }
]
`.trim();

/**
 * Prompt for the Fit Scoring Agent.
 */
const buildFitScoringPrompt = (sponsor, campaign) => `
Rate how well this company fits as a sponsor for the event. Score 0–100.

Company: ${sponsor.name} (${sponsor.category}) in ${sponsor.location}
Website: ${sponsor.website || "N/A"}

Event: ${campaign.eventName}
Audience: ${campaign.audienceSize}+ ${campaign.audienceType}
Location: ${campaign.location}
Needs: ${(campaign.needs || []).join(", ")}

Respond ONLY with JSON:
{ "fitScore": 75, "fitReason": "One or two sentences explaining the score." }
`.trim();

/**
 * Prompt for the Contact Agent.
 */
const buildContactPrompt = (sponsor) => `
Find the best contact email for partnerships/sponsorships at this company.

Company: ${sponsor.name}
Website: ${sponsor.website || "unknown"}
Category: ${sponsor.category}

Common patterns: partnerships@domain.com, events@domain.com, campus@domain.com

Respond ONLY with JSON:
{ "contactEmail": "...", "contactPage": "https://...", "contactConfidence": "HIGH|MEDIUM|LOW" }
`.trim();

/**
 * Prompt for the Proposal Agent.
 */
const buildProposalPrompt = (campaign, sponsor) => `
Write a professional sponsorship outreach email from ${campaign.orgName} to ${sponsor.name}.

Event: ${campaign.eventName} | Location: ${campaign.location} | Date: ${new Date(campaign.eventDate).toDateString()}
Audience: ${campaign.audienceSize}+ ${campaign.audienceType}
Funding Goal: ₹${campaign.fundingGoal}
Sponsor Fit Reason: ${sponsor.fitReason}
Needs: ${(campaign.needs || []).join(", ")}
Sponsorship Tiers: ${JSON.stringify(campaign.strategy?.sponsorshipTiers || [])}

Write a warm, concise, professional email. Respond ONLY with JSON:
{
  "emailSubject": "...",
  "emailBody": "...",
  "proposalHtml": "<html>...</html>"
}
`.trim();

/**
 * Prompt for the Reply Classifier Agent.
 */
const buildReplyClassifierPrompt = (message) => `
Classify this sponsorship reply email into one of these categories:
INTERESTED | MEETING_REQUESTED | REJECTED | WRONG_CONTACT | FOLLOW_UP_DUE | NEEDS_MORE_INFO

Reply: "${message}"

Respond ONLY with JSON:
{
  "category": "INTERESTED",
  "confidence": 90,
  "nextAction": "What to do next in one sentence.",
  "summary": "Brief summary."
}
`.trim();

/**
 * Prompt for the Follow-Up Agent.
 */
const buildFollowUpPrompt = (sponsor, campaign, classification, originalMessage) => `
Write a follow-up email in response to this sponsor reply.

Sponsor: ${sponsor.name}
Event: ${campaign.eventName} by ${campaign.orgName}
Reply Classification: ${classification.category}
Original Reply: "${originalMessage}"

Respond ONLY with JSON:
{
  "subject": "Re: Sponsorship Opportunity - ${campaign.eventName}",
  "body": "...",
  "type": "FOLLOW_UP|MEETING|INFO_REQUEST"
}
`.trim();

/**
 * Prompt for the Report Agent.
 */
const buildReportPrompt = (metrics, campaign) => `
Generate an executive summary for this sponsorship campaign performance.

Campaign: ${campaign.eventName} by ${campaign.orgName}
Status: ${campaign.status}
Metrics: ${JSON.stringify(metrics)}

Respond ONLY with JSON:
{
  "executiveSummary": "2-3 sentence overview.",
  "keyInsights": ["insight 1", "insight 2", "insight 3"],
  "recommendations": ["action 1", "action 2"],
  "riskFlags": ["risk 1"] 
}
`.trim();

module.exports = {
  buildPlannerPrompt,
  buildDiscoveryPrompt,
  buildFitScoringPrompt,
  buildContactPrompt,
  buildProposalPrompt,
  buildReplyClassifierPrompt,
  buildFollowUpPrompt,
  buildReportPrompt,
};