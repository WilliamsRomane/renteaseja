const dotenv = require("dotenv");
dotenv.config();
function parseOrigins(value, fallback) {
  const raw = value || fallback;
  return raw
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

module.exports = {
  port: process.env.PORT || 4000,
  nodeEnv: process.env.NODE_ENV || "development",
  jwtSecret: process.env.JWT_SECRET || "unsafe_secret",
  fygaro: {
    buttonUrl: process.env.FYGARO_BUTTON_URL || "",
    publicKey: process.env.FYGARO_PUBLIC_KEY || "",
    secret: process.env.FYGARO_SECRET || "",
    webhookSecret: process.env.FYGARO_WEBHOOK_SECRET || "",
    currency: process.env.FYGARO_CURRENCY || "USD",
    subscriptionAmount: Number(process.env.FYGARO_SUBSCRIPTION_AMOUNT || 100),
  },
  appBaseUrl: process.env.APP_BASE_URL || "http://localhost:4200",
  backendBaseUrl:
    process.env.BACKEND_BASE_URL || `http://localhost:${process.env.PORT || 4000}`,
  allowedOrigins: parseOrigins(
    process.env.ALLOWED_ORIGINS,
    process.env.APP_BASE_URL || "http://localhost:4200",
  ),
  db: {
    dialect: process.env.DATABASE_DIALECT || "sqlite",
    storage: process.env.DATABASE_STORAGE || "./database.sqlite",
    host: process.env.DATABASE_HOST || "localhost",
    port: process.env.DATABASE_PORT || "3306",
    database: process.env.DATABASE_NAME || "rentease",
    username: process.env.DATABASE_USER || "root",
    password: process.env.DATABASE_PASSWORD || "",
  },
};
