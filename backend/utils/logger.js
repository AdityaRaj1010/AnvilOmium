const fs = require("fs");
const path = require("path");

// Ensure logs directory exists
const logsDir = path.join(__dirname, "../logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const LEVELS = { error: 0, warn: 1, info: 2, http: 3, debug: 4 };
const COLORS = {
  error: "\x1b[31m",
  warn:  "\x1b[33m",
  info:  "\x1b[36m",
  http:  "\x1b[35m",
  debug: "\x1b[32m",
  reset: "\x1b[0m",
};

const currentLevel = process.env.LOG_LEVEL || (process.env.NODE_ENV === "production" ? "info" : "debug");

const shouldLog = (level) => LEVELS[level] <= LEVELS[currentLevel];

const format = (level, message, meta = {}) => {
  const ts = new Date().toISOString();
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
  return `[${ts}] [${level.toUpperCase()}] ${message}${metaStr}`;
};

const writeToFile = (level, line) => {
  try {
    const file = path.join(logsDir, `${level === "error" ? "error" : "combined"}.log`);
    fs.appendFileSync(file, line + "\n");
  } catch (_) {}
};

const log = (level, message, meta = {}) => {
  if (!shouldLog(level)) return;
  const line = format(level, message, meta);
  const colored = `${COLORS[level]}${line}${COLORS.reset}`;
  if (level === "error") {
    console.error(colored);
    writeToFile("error", line);
  } else {
    console.log(colored);
  }
  writeToFile("combined", line);
};

const logger = {
  error: (msg, meta) => log("error", msg, meta),
  warn:  (msg, meta) => log("warn",  msg, meta),
  info:  (msg, meta) => log("info",  msg, meta),
  http:  (msg, meta) => log("http",  msg, meta),
  debug: (msg, meta) => log("debug", msg, meta),

  agentStart: (agentName, campaignId, input = {}) =>
    log("info", `[AGENT START] ${agentName}`, { campaignId, inputKeys: Object.keys(input) }),

  agentSuccess: (agentName, campaignId, durationMs) =>
    log("info", `[AGENT SUCCESS] ${agentName} (${durationMs}ms)`, { campaignId }),

  agentFail: (agentName, campaignId, error) =>
    log("error", `[AGENT FAIL] ${agentName}: ${error}`, { campaignId }),

  n8nCall: (agentName, url) =>
    log("debug", `[N8N] Calling ${agentName}`, { url }),

  n8nSuccess: (agentName, durationMs) =>
    log("info", `[N8N] ${agentName} responded (${durationMs}ms)`),

  n8nFallback: (agentName, reason) =>
    log("warn", `[N8N FALLBACK] ${agentName} using local logic`, { reason }),
};

module.exports = logger;