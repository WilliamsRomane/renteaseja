const express = require("express");
const { body, validationResult } = require("express-validator");
const { Op } = require("sequelize");
const auth = require("../middleware/auth");
const { requireRole } = require("../middleware/role");
const { Tenant, Payment, Notification } = require("../models");
const { generateReceipt } = require("../services/receiptService");
const { createCheckoutUrl, verifyWebhook, parsePayload, getReference, getTransactionId } = require("../services/fygaroService");

const router = express.Router();

function dueDateFor(tenant) {
  if (tenant.nextDueDate) return new Date(tenant.nextDueDate);
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), tenant.property?.dueDay || 1);
}

async function outstandingFor(tenant) {
  const paid = await Payment.sum("amount", { where: { tenantId: tenant.id, status: "paid", paymentDate: { [Op.gte]: dueDateFor(tenant) } } });
  return Math.max(0, Number(tenant.rentAmount) - (Number(paid) || 0));
}

async function finalizeRentPayment(reference, providerTransactionId) {
  const payment = await Payment.findOne({ where: { transactionId: reference } });
  if (!payment || payment.status === "paid") return payment;
  const tenant = await Tenant.findByPk(payment.tenantId, { include: ["user", "property"] });
  if (!tenant) throw new Error("Tenant profile not found");
  const outstanding = await outstandingFor(tenant);
  payment.status = "paid";
  payment.paymentDate = new Date();
  payment.paymentProvider = "fygaro";
  payment.providerTransactionId = providerTransactionId ? String(providerTransactionId) : null;
  payment.balanceRemaining = Math.max(0, outstanding - Number(payment.amount));
  payment.description = `Fygaro rent payment ${reference}`;
  await payment.save();
  if (!payment.balanceRemaining) {
    const nextDueDate = dueDateFor(tenant);
    nextDueDate.setMonth(nextDueDate.getMonth() + 1);
    tenant.nextDueDate = nextDueDate.toISOString().slice(0, 10);
    await tenant.save();
  }
  await Notification.create({ landlordId: tenant.property.landlordId, tenantId: tenant.id, propertyId: tenant.propertyId, type: payment.balanceRemaining ? "short_payment_received" : "payment_received", message: `${tenant.user?.name || "A tenant"} paid $${Number(payment.amount).toFixed(2)} through Fygaro for ${tenant.property?.address || "their property"}.` });
  try { await generateReceipt(payment, tenant, tenant.property); } catch (error) { console.error("[Receipt] Failed", error); }
  return payment;
}

router.post("/fygaro/session", auth, requireRole("tenant"), body("amount").optional().isFloat({ gt: 0 }), async (req, res) => {
  if (!validationResult(req).isEmpty()) return res.status(400).json({ message: "Enter a valid payment amount." });
  try {
    const tenant = await Tenant.findOne({ where: { userId: req.user.id }, include: ["property"] });
    if (!tenant) return res.status(404).json({ message: "Tenant profile not found" });
    const outstanding = await outstandingFor(tenant);
    const amount = req.body.amount ? Number(req.body.amount) : outstanding;
    if (!outstanding) return res.status(400).json({ message: "No outstanding rent to pay." });
    if (amount > outstanding) return res.status(400).json({ message: "Payment amount cannot exceed outstanding rent." });
    const reference = `fygaro_rent_${tenant.id}_${Date.now()}`;
    await Payment.create({ tenantId: tenant.id, amount, status: "pending", transactionId: reference, paymentProvider: "fygaro", description: `Fygaro checkout ${reference}` });
    return res.json({ checkoutUrl: createCheckoutUrl({ amount, reference }) });
  } catch (error) {
    console.error("[Fygaro] Could not start rent checkout", error);
    return res.status(500).json({ message: error.message || "Could not start Fygaro checkout." });
  }
});

router.post("/fygaro/webhook", async (req, res) => {
  if (!verifyWebhook(req)) return res.status(401).json({ message: "Invalid Fygaro webhook signature" });
  try {
    const payload = parsePayload(req);
    const reference = getReference(payload);
    if (reference?.startsWith("fygaro_rent_")) await finalizeRentPayment(reference, getTransactionId(payload));
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("[Fygaro] Rent webhook failed", error);
    return res.status(500).json({ message: "Webhook processing failed" });
  }
});

module.exports = router;
