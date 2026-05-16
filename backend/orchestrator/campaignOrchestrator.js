const Campaign = require("../models/Campaign");
const Sponsor = require("../models/Sponsor");
const Proposal = require("../models/Proposal");
const EmailLog = require("../models/EmailLog");

const runAgent = require("./agentRunner");
const { callN8nAgent } = require("../services/llmService");

// Local JS fallbacks — used only when n8n URL is not configured or n8n call fails
const plannerAgentFallback = require("../agents/plannerAgent");
const sponsorDiscoveryAgentFallback = require("../agents/sponsorDiscoveryAgent");
const fitScoringAgentFallback = require("../agents/fitScoringAgent");
const proposalAgentFallback = require("../agents/proposalAgent");
const emailAgentFallback = require("../agents/emailAgent");

// ─── Agent Wrappers ────────────────────────────────────────────────────────────
// Each wrapper tries n8n first. If n8n returns null (not configured or failed),
// it falls back to the local JS implementation transparently.

const runPlannerAgent = async (campaign) => {
  const n8nResult = await callN8nAgent("planner", {
    organizationName: campaign.orgName,
    eventName: campaign.eventName,
    eventType: campaign.eventType,
    description: campaign.description,
    audience: campaign.audienceType,
    audienceSize: campaign.audienceSize,
    location: campaign.location,
    fundingGoal: campaign.fundingGoal,
    sponsorshipNeeds: campaign.needs,
  });

  if (n8nResult) {
    // n8n wraps the agent output — unwrap if needed
    const data = n8nResult?.output ?? n8nResult;
    return {
      campaignSummary: data.campaignSummary ?? "",
      sponsorCategories: data.sponsorCategories ?? [],
      targetSponsorTypes: data.targetSponsorTypes ?? [],
      recommendedSponsors: data.recommendedSponsors ?? [],
      outreachStrategy: data.outreachStrategy ?? data.outreachPlan ?? "",
      sponsorshipTiers: data.sponsorshipTiers ?? [],
    };
  }

  return plannerAgentFallback(campaign);
};

const runDiscoveryAgent = async (campaign, strategy) => {
  const n8nResult = await callN8nAgent("discovery", {
    campaignSummary: strategy.campaignSummary,
    sponsorCategories: strategy.sponsorCategories,
    targetSponsorTypes: strategy.targetSponsorTypes,
    recommendedSponsors: strategy.recommendedSponsors,
    outreachStrategy: strategy.outreachStrategy,
    location: campaign.location,
    audience: campaign.audienceType,
    audienceSize: campaign.audienceSize,
    fundingGoal: campaign.fundingGoal,
  });

  if (n8nResult) {
    const data = n8nResult?.output ?? n8nResult;
    // Agent 2 returns { discoveredSponsors: [...] }
    return data.discoveredSponsors ?? data ?? [];
  }

  return sponsorDiscoveryAgentFallback(campaign);
};

const runFitScoringAgent = async (sponsor, campaign, strategy) => {
  const n8nResult = await callN8nAgent("fitScoring", {
    campaignSummary: strategy.campaignSummary,
    audience: campaign.audienceType,
    audienceSize: campaign.audienceSize,
    location: campaign.location,
    fundingGoal: campaign.fundingGoal,
    discoveredSponsors: [sponsor],
  });

  if (n8nResult) {
    const data = n8nResult?.output ?? n8nResult;
    // Agent 3 returns { scoredSponsors: [...] } — grab the first (and only) entry
    const scored = data.scoredSponsors?.[0] ?? data;
    return {
      fitScore: scored.fitScore ?? 60,
      fitReason: scored.reasoning ?? scored.audienceMatch ?? "Fit scored by n8n agent.",
      sponsorshipLikelihood: scored.sponsorshipLikelihood ?? null,
      recommendedPriority: scored.recommendedPriority ?? null,
      titleSponsorPotential: scored.titleSponsorPotential ?? null,
    };
  }

  return fitScoringAgentFallback({ sponsor, campaign });
};

const runContactAgent = async (sponsor, campaign, strategy) => {
  const n8nResult = await callN8nAgent("contact", {
    campaignSummary: strategy.campaignSummary,
    audience: campaign.audienceType,
    location: campaign.location,
    scoredSponsors: [
      {
        companyName: sponsor.name ?? sponsor.companyName,
        category: sponsor.category,
        fitScore: sponsor.fitScore,
        sponsorshipLikelihood: sponsor.sponsorshipLikelihood,
        audienceMatch: sponsor.fitReason,
        recommendedPriority: sponsor.recommendedPriority,
        titleSponsorPotential: sponsor.titleSponsorPotential,
      },
    ],
  });

  if (n8nResult) {
    const data = n8nResult?.output ?? n8nResult;
    // Agent 4 returns { contactIntelligence: [...] }
    const contact = data.contactIntelligence?.[0] ?? data;
    return {
      idealContactRole: contact.idealContactRole ?? null,
      targetDepartment: contact.targetDepartment ?? null,
      recommendedChannel: contact.recommendedChannel ?? null,
      responseProbability: contact.responseProbability ?? null,
      recommendedApproach: contact.recommendedApproach ?? null,
    };
  }

  // No local fallback for contact agent — return empty gracefully
  return {};
};

const runProposalAgent = async (campaign, sponsor, strategy) => {
  const n8nResult = await callN8nAgent("proposal", {
    campaign: campaign.toObject ? campaign.toObject() : campaign,
    sponsor: sponsor.toObject ? sponsor.toObject() : sponsor,
    strategy,
  });

  if (n8nResult) {
    const data = n8nResult?.output ?? n8nResult;
    return {
      emailSubject: data.emailSubject ?? `Sponsorship Opportunity — ${campaign.eventName}`,
      emailBody: data.emailBody ?? "",
      proposalHtml: data.proposalHtml ?? "",
      sponsorshipTiers: data.sponsorshipTiers ?? strategy.sponsorshipTiers ?? [],
      status: data.status ?? "READY",
    };
  }

  return proposalAgentFallback({ campaign, sponsor });
};

const runEmailAgent = async (sponsor, proposal) => {
  const n8nResult = await callN8nAgent("email", {
    sponsor: sponsor.toObject ? sponsor.toObject() : sponsor,
    proposal: proposal.toObject ? proposal.toObject() : proposal,
    mode: "DRAFT",
  });

  if (n8nResult) {
    const data = n8nResult?.output ?? n8nResult;
    return {
      to: data.to ?? sponsor.contactEmail,
      subject: data.subject ?? proposal.emailSubject,
      body: data.body ?? proposal.emailBody,
      type: data.type ?? "OUTREACH",
      status: data.status ?? "DRAFTED",
      providerMessageId: data.providerMessageId ?? null,
      sentAt: data.sentAt ?? null,
    };
  }

  return emailAgentFallback({ sponsor, proposal, mode: "DRAFT" });
};

// ─── Main Workflow ─────────────────────────────────────────────────────────────

const startCampaignWorkflow = async (campaignId) => {
  const campaign = await Campaign.findById(campaignId);
  if (!campaign) throw new Error("Campaign not found");

  // ── Step 1: Plan ────────────────────────────────────────────────────────────
  campaign.status = "PLANNING";
  await campaign.save();

  const strategy = await runAgent({
    campaignId: campaign._id,
    agentName: "Planner Agent",
    input: campaign.toObject(),
    handler: () => runPlannerAgent(campaign),
  });

  campaign.strategy = strategy;
  campaign.status = "DISCOVERING_SPONSORS";
  await campaign.save();

  // ── Step 2: Discover ────────────────────────────────────────────────────────
  const discoveredSponsors = await runAgent({
    campaignId: campaign._id,
    agentName: "Sponsor Discovery Agent",
    input: { campaign: campaign.toObject(), strategy },
    handler: () => runDiscoveryAgent(campaign, strategy),
  });

  const savedSponsors = [];
  const savedProposals = [];
  const savedEmails = [];

  // ── Steps 3–6: Per-sponsor loop ─────────────────────────────────────────────
  for (const sponsor of discoveredSponsors) {

    // Step 3: Fit Scoring
    const scoreResult = await runAgent({
      campaignId: campaign._id,
      agentName: "Fit Scoring Agent",
      input: { sponsor, campaign: campaign.toObject(), strategy },
      handler: () => runFitScoringAgent(sponsor, campaign, strategy),
    });

    // Step 4: Contact Intelligence
    const contactResult = await runAgent({
      campaignId: campaign._id,
      agentName: "Contact Agent",
      input: { sponsor, campaign: campaign.toObject(), strategy },
      handler: () => runContactAgent(sponsor, campaign, strategy),
    });

    // Save enriched sponsor to DB
    const savedSponsor = await Sponsor.create({
      campaignId: campaign._id,
      name: sponsor.companyName ?? sponsor.name,
      website: sponsor.website ?? "",
      category: sponsor.category,
      location: sponsor.location ?? campaign.location,
      contactEmail: sponsor.contactEmail ?? "",
      contactConfidence: sponsor.contactConfidence ?? "UNKNOWN",
      sourceUrl: sponsor.sourceUrl ?? "",
      fitScore: scoreResult.fitScore,
      fitReason: scoreResult.fitReason,
      sponsorshipLikelihood: scoreResult.sponsorshipLikelihood,
      recommendedPriority: scoreResult.recommendedPriority,
      titleSponsorPotential: scoreResult.titleSponsorPotential,
      // Contact intelligence fields
      idealContactRole: contactResult.idealContactRole,
      targetDepartment: contactResult.targetDepartment,
      recommendedChannel: contactResult.recommendedChannel,
      responseProbability: contactResult.responseProbability,
      recommendedApproach: contactResult.recommendedApproach,
      status: "FIT_SCORED",
    });

    savedSponsors.push(savedSponsor);

    // Step 5: Proposal
    const generatedProposal = await runAgent({
      campaignId: campaign._id,
      sponsorId: savedSponsor._id,
      agentName: "Proposal Agent",
      input: { campaign: campaign.toObject(), sponsor: savedSponsor.toObject(), strategy },
      handler: () => runProposalAgent(campaign, savedSponsor, strategy),
    });

    const savedProposal = await Proposal.create({
      campaignId: campaign._id,
      sponsorId: savedSponsor._id,
      emailSubject: generatedProposal.emailSubject,
      emailBody: generatedProposal.emailBody,
      proposalHtml: generatedProposal.proposalHtml,
      sponsorshipTiers: generatedProposal.sponsorshipTiers,
      status: generatedProposal.status || "READY",
    });

    savedProposals.push(savedProposal);

    // Step 6: Draft Email
    const draftedEmail = await runAgent({
      campaignId: campaign._id,
      sponsorId: savedSponsor._id,
      agentName: "Email Outreach Agent",
      input: { sponsor: savedSponsor.toObject(), proposal: savedProposal.toObject() },
      handler: () => runEmailAgent(savedSponsor, savedProposal),
    });

    const savedEmail = await EmailLog.create({
      campaignId: campaign._id,
      sponsorId: savedSponsor._id,
      proposalId: savedProposal._id,
      to: draftedEmail.to,
      subject: draftedEmail.subject,
      body: draftedEmail.body,
      type: draftedEmail.type,
      status: draftedEmail.status,
      providerMessageId: draftedEmail.providerMessageId,
      sentAt: draftedEmail.sentAt,
    });

    savedEmails.push(savedEmail);

    savedSponsor.status = "PROPOSAL_GENERATED";
    await savedSponsor.save();
  }

  campaign.status = "OUTREACH_RUNNING";
  await campaign.save();

  return {
    campaign,
    strategy,
    sponsorsCreated: savedSponsors.length,
    proposalsCreated: savedProposals.length,
    emailsDrafted: savedEmails.length,
    sponsors: savedSponsors,
    proposals: savedProposals,
    emails: savedEmails,
  };
};

module.exports = { startCampaignWorkflow };