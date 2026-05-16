const crypto = require("crypto");
const logger = require("../utils/logger");

/**
 * Generate a hex trace ID (16 bytes = 32 hex chars — W3C traceparent standard).
 */
const generateTraceId = () => crypto.randomBytes(16).toString("hex");

/**
 * Generate a hex span ID (8 bytes = 16 hex chars).
 */
const generateSpanId  = () => crypto.randomBytes(8).toString("hex");

/**
 * Build a W3C traceparent header value.
 * Format: 00-<traceId>-<spanId>-01
 */
const buildTraceparent = (traceId, spanId) => `00-${traceId}-${spanId}-01`;

/**
 * Start a new trace span.
 * Returns an object you carry through an agent run.
 *
 * @param {string} agentName
 * @param {string} campaignId
 * @returns {{ traceId, spanId, traceparent, agentName, campaignId, startedAt }}
 */
const startSpan = (agentName, campaignId) => {
  const traceId   = generateTraceId();
  const spanId    = generateSpanId();
  const startedAt = Date.now();
  logger.debug(`[Trace] START ${agentName}`, { traceId, campaignId });
  return { traceId, spanId, traceparent: buildTraceparent(traceId, spanId), agentName, campaignId, startedAt };
};

/**
 * Finish a trace span and log duration.
 *
 * @param {object} span - Returned from startSpan
 * @param {"SUCCESS"|"FAILED"} status
 * @param {string} [error]
 * @returns {{ durationMs, status }}
 */
const endSpan = (span, status = "SUCCESS", error = "") => {
  const durationMs = Date.now() - span.startedAt;
  const logFn = status === "FAILED" ? logger.agentFail : logger.agentSuccess;
  if (status === "FAILED") {
    logger.agentFail(span.agentName, span.campaignId, error);
  } else {
    logger.agentSuccess(span.agentName, span.campaignId, durationMs);
  }
  return { durationMs, status };
};

/**
 * Optionally export span to OTLP collector (Jaeger, Tempo, etc.)
 * Set OTLP_ENDPOINT in .env to enable.
 */
const exportSpan = async (span, status, durationMs, error = "") => {
  const endpoint = process.env.OTLP_ENDPOINT;
  if (!endpoint) return;

  const payload = {
    resourceSpans: [{
      resource: { attributes: [{ key: "service.name", value: { stringValue: "fundforge-backend" } }] },
      scopeSpans: [{
        spans: [{
          traceId:            span.traceId,
          spanId:             span.spanId,
          name:               span.agentName,
          kind:               3, // CLIENT
          startTimeUnixNano:  String(span.startedAt * 1_000_000),
          endTimeUnixNano:    String((span.startedAt + durationMs) * 1_000_000),
          status:             { code: status === "SUCCESS" ? 1 : 2, message: error },
          attributes: [
            { key: "campaign.id",  value: { stringValue: span.campaignId || "" } },
            { key: "agent.name",   value: { stringValue: span.agentName } },
          ],
        }],
      }],
    }],
  };

  try {
    const https = require("https");
    const http  = require("http");
    const body  = JSON.stringify(payload);
    const parsed = new URL(endpoint);
    const lib   = parsed.protocol === "https:" ? https : http;
    const req   = lib.request({
      hostname: parsed.hostname,
      port:     parsed.port,
      path:     parsed.pathname,
      method:   "POST",
      headers:  { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(body) },
    });
    req.on("error", () => {});
    req.write(body);
    req.end();
  } catch (_) {}
};

module.exports = { startSpan, endSpan, exportSpan, generateTraceId, generateSpanId, buildTraceparent };