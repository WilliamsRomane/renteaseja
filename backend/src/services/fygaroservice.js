const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const config = require("../config");

function assertConfigured() {
  if (!config.fygaro.buttonUrl || !config.fygaro.publicKey || !config.fygaro.secret) {
    throw new Error("Fygaro is not configured. Add FYGARO_BUTTON_URL, FYGARO_PUBLIC_KEY, and FYGARO_SECRET.");
  }
}

function createCheckoutUrl({ amount, reference }) {
  assertConfigured();
  const token = jwt.sign(
    {
      amount: Number(amount).toFixed(2),
      currency: config.fygaro.currency,
      custom_reference: reference,
    },
    config.fygaro.secret,
    { algorithm: "HS256", expiresIn: "20m", header: { kid: config.fygaro.publicKey } },
  );
  const url = new URL(config.fygaro.buttonUrl);
  url.searchParams.set("jwt", token);
  return url.toString();
}

function verifyWebhook(req) {
  const rawBody = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(JSON.stringify(req.body || {}));
  const header = req.headers["fygaro-signature"];
  const keyId = req.headers["fygaro-key-id"];
  if (!config.fygaro.webhookSecret || typeof header !== "string" || keyId !== config.fygaro.publicKey) {
    return false;
  }

  const parts = Object.fromEntries(header.split(",").map((part) => part.trim().split("=", 2)));
  const timestamp = Number(parts.t);
  if (!timestamp || Math.abs(Date.now() / 1000 - timestamp) > 300) return false;

  const expected = crypto
    .createHmac("sha256", config.fygaro.webhookSecret)
    .update(`${timestamp}.${rawBody.toString("utf8")}`)
    .digest("hex");
  const signatures = header
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.startsWith("v1="))
    .map((part) => part.slice(3));
  return signatures.some(
    (signature) =>
      signature.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected)),
  );
}

function parsePayload(req) {
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body || {});
  return JSON.parse(raw);
}

function getReference(payload) {
  return payload.custom_reference || payload.data?.custom_reference || payload.payment?.custom_reference || null;
}

function getTransactionId(payload) {
  return payload.reference || payload.id || payload.data?.reference || payload.data?.id || null;
}

module.exports = { createCheckoutUrl, verifyWebhook, parsePayload, getReference, getTransactionId };
