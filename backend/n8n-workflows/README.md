# FundForge — n8n Agent Integration Guide

## Architecture Overview

```
Frontend  ──►  Express API  ──►  Local JS Agent  (fallback)
                    │
                    └──►  n8n Webhook  ──►  OpenAI  ──►  Response
```

Each of the 10 agents has:
- A **local JS fallback** (always works, rule-based or template-based)
- An **n8n webhook** (AI-powered, used when `N8N_BASE_URL` is configured)

When n8n is reachable, the AI version runs. Otherwise the local version handles it transparently.

---

## Setup Steps

### 1. Install & Run n8n

```bash
# Cloud (recommended for hackathon)
# Sign up at https://app.n8n.cloud — free tier works fine

# OR run locally with Docker
docker run -it --rm \
  --name n8n \
  -p 5678:5678 \
  -v n8n_data:/home/node/.n8n \
  docker.n8n.io/n8nio/n8n
```

### 2. Set Up OpenAI Credentials in n8n

1. Open n8n → Settings → Credentials → New
2. Choose "OpenAI API"
3. Paste your OpenAI API key
4. Save as `OpenAI account`

### 3. Import the 10 Workflow Files

For each JSON file in this `n8n-workflows/` folder:

1. Open n8n → Workflows → Import from File
2. Select the `.json` file
3. Open the imported workflow
4. Click the **OpenAI node** → select your OpenAI credential
5. **Activate** the workflow (toggle at top-right)
6. Copy the **Webhook URL** shown in the Webhook node (Test or Production URL)

### 4. Configure Your .env

After activating all workflows, set these in your backend `.env`:

```env
N8N_BASE_URL=https://your-n8n-instance.app.n8n.cloud   # or http://localhost:5678

# Paste the webhook path for each activated workflow:
N8N_PLANNER_WEBHOOK=webhook/planner-agent
N8N_DISCOVERY_WEBHOOK=webhook/discovery-agent
N8N_FIT_SCORING_WEBHOOK=webhook/fit-scoring-agent
N8N_CONTACT_WEBHOOK=webhook/contact-agent
N8N_PROPOSAL_WEBHOOK=webhook/proposal-agent
N8N_EMAIL_WEBHOOK=webhook/email-agent
N8N_FOLLOWUP_WEBHOOK=webhook/followup-agent
N8N_REPLY_CLASSIFIER_WEBHOOK=webhook/reply-classifier-agent
N8N_CRM_WEBHOOK=webhook/crm-agent
N8N_REPORT_WEBHOOK=webhook/report-agent
```

> **Note:** The webhook **path** (not the full URL) goes in the env var.  
> If your n8n webhook URL is `https://myapp.n8n.cloud/webhook/planner-agent`,  
> then `N8N_BASE_URL=https://myapp.n8n.cloud` and `N8N_PLANNER_WEBHOOK=webhook/planner-agent`.

### 5. Verify Connection

```bash
# Check which agents are configured
GET http://localhost:5000/api/agents

# Ping all configured webhooks
POST http://localhost:5000/api/agents/ping
```

---

## The 10 Agents

| # | File | Webhook Path | Purpose |
|---|------|--------------|---------|
| 1 | `01-planner-agent.json` | `webhook/planner-agent` | Generates campaign strategy & tiers |
| 2 | `02-discovery-agent.json` | `webhook/discovery-agent` | Discovers 10 potential sponsors |
| 3 | `03-fit-scoring-agent.json` | `webhook/fit-scoring-agent` | Scores sponsor–campaign fit (0–100) |
| 4 | `04-contact-agent.json` | `webhook/contact-agent` | Finds partnership contact emails |
| 5 | `05-proposal-agent.json` | `webhook/proposal-agent` | Generates personalised outreach email |
| 6 | `06-email-agent.json` | `webhook/email-agent` | Drafts or sends outreach emails |
| 7 | `07-followup-agent.json` | `webhook/followup-agent` | Writes context-aware follow-up replies |
| 8 | `08-reply-classifier-agent.json` | `webhook/reply-classifier-agent` | Classifies sponsor reply intent |
| 9 | `09-crm-agent.json` | `webhook/crm-agent` | Syncs sponsor status changes |
| 10 | `10-report-agent.json` | `webhook/report-agent` | Generates executive campaign reports |

---

## n8n Async Callback (Optional)

For long-running workflows, n8n can POST results back to FundForge instead of waiting:

**Callback endpoint:** `POST /api/agents/n8n/callback`

**Payload shape:**
```json
{
  "agentKey": "discovery",
  "campaignId": "...",
  "sponsorId": "...",
  "result": { ... },
  "status": "SUCCESS",
  "error": null
}
```

Add an **HTTP Request node** at the end of any n8n workflow pointing to this endpoint.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Agent shows `n8nConfigured: false` | Set `N8N_BASE_URL` and the matching `N8N_*_WEBHOOK` env var |
| Webhook returns 404 | Make sure the workflow is **activated** in n8n |
| OpenAI node fails | Check your OpenAI credential in n8n Settings → Credentials |
| Local fallback always used | Correct — this is by design when n8n is unreachable |
| `MODULE_NOT_FOUND` on startup | Run `npm install` in the `backend/` folder |
