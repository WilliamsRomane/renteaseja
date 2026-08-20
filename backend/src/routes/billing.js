const express = require("express");
const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/role");
const { User } = require("../models");
const config = require("../config");
const { createCheckoutUrl, verifyWebhook, parsePayload, getReference, getTransactionId } = require("../services/fygaroService");

const router = express.Router();

router.post("/fygaro/webhook", async (req, res) => {
  if (!verifyWebhook(req)) return res.status(401).json({ message: "Invalid Fygaro webhook signature" });
  try {
    const payload = parsePayload(req);
    const match = /^fygaro_sub_(\d+)_/.exec(getReference(payload) || "");
    if (match) {
      const user = await User.findByPk(Number(match[1]));
      if (user) await user.update({ subscriptionStatus: "active", subscriptionPlan: "fygaro", stripeSubscriptionId: String(getTransactionId(payload) || getReference(payload)) });
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("[Fygaro] Subscription webhook failed", error);
    return res.status(500).json({ message: "Webhook processing failed" });
  }
});

router.use(auth);
router.use(requireRole("landlord"));

router.get("/subscription-status", async (req, res) => {
  const user = await User.findByPk(req.user.id);
  if (!user) return res.status(404).json({ message: "User not found" });
  const status = user.subscriptionStatus || "inactive";
  return res.json({ subscriptionStatus: status, subscriptionPlan: user.subscriptionPlan || "fygaro", subscriptionCurrentPeriodEnd: user.subscriptionCurrentPeriodEnd, isActive: ["active", "trialing"].includes(status) });
});

router.post("/checkout-session", async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    const reference = `fygaro_sub_${user.id}_${Date.now()}`;
    await user.update({ subscriptionStatus: "pending", subscriptionPlan: "fygaro" });
    return res.json({ checkoutUrl: createCheckoutUrl({ amount: config.fygaro.subscriptionAmount, reference }) });
  } catch (error) {
    console.error("[Fygaro] Could not start subscription checkout", error);
    return res.status(500).json({ message: error.message || "Could not start Fygaro checkout." });
  }
});

module.exports = router;
