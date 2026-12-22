import Joi from "joi";

export type NodeEnvironment = "development" | "staging" | "production";

export interface Environment {
  NODE_ENV: NodeEnvironment;
  DEPLOY_ENV: NodeEnvironment;
  PORT: number;
  APP_VERSION: string;
  LOG_LEVEL: string;
  CORS_ORIGINS: string;
  CUSTOMER_WEB_URL?: string;
  DATABASE_URL: string;
  DATABASE_SSL: boolean;
  REDIS_URL: string;
  SWAGGER_ENABLED: boolean;
  PII_ENCRYPTION_KEY: string;
  PII_HASH_PEPPER: string;
  OTP_PEPPER: string;
  JWT_SECRET: string;
  ACCESS_TOKEN_TTL_SECONDS: number;
  REFRESH_TOKEN_TTL_SECONDS: number;
  ADMIN_INACTIVITY_TIMEOUT_SECONDS: number;
  SMS_PROVIDER: "noop" | "sling" | "termii";
  SLING_BASE_URL: string;
  SLING_API_TOKEN?: string;
  SLING_SENDER_ID?: string;
  SLING_MESSAGE_TYPE: "transactional" | "promotional";
  SLING_TIMEOUT_MS: number;
  TERMII_BASE_URL: string;
  TERMII_API_KEY?: string;
  TERMII_SENDER_ID?: string;
  TERMII_CHANNEL: "generic" | "dnd";
  TERMII_TIMEOUT_MS: number;
  EMAIL_PROVIDER: "noop" | "smtp" | "resend";
  SMTP_HOST?: string;
  SMTP_PORT?: number;
  SMTP_SECURE?: boolean;
  SMTP_USER?: string;
  SMTP_PASS?: string;
  SMTP_FROM?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
  RESEND_REPLY_TO?: string;
  MEDIA_PROVIDER: "noop" | "cloudinary";
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  CLOUDINARY_FOLDER: string;
  PAYMENT_PROVIDER: "local" | "paystack" | "moment";
  PAYSTACK_SECRET_KEY?: string;
  PAYSTACK_BASE_URL: string;
  MOMENT_SECRET_KEY?: string;
  MOMENT_BASE_URL: string;
  MOMENT_WEBHOOK_SECRET?: string;
  MOMENT_WEBHOOK_REPLAY_LOG: boolean;
  MOMENT_VISIBLE_PAYMENT_METHODS: string;
  DINEOUT_ACCOUNT_ID?: string;
  PLATFORM_COMMISSION_BPS: number;
  VAT_BPS: number;
  DELIVERY_FEE_MINOR: number;
  PUSH_PROVIDER: "noop" | "firebase";
  FIREBASE_PROJECT_ID?: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
  FIREBASE_PRIVATE_KEY_BASE64?: string;
  ADDRESS_AUTOCOMPLETE_PROVIDER: "google" | "opencage";
  GOOGLE_MAPS_API_KEY?: string;
  OPENCAGE_API_KEY?: string;
  OPENCAGE_BASE_URL: string;
  RIDER_TRACKING_PROVIDER: "app" | "nav_naija";
  RIDER_REQUIRE_APP_AND_TRACKER: boolean;
  NAV_NAIJA_BASE_URL: string;
  NAV_NAIJA_API_KEY?: string;
  NAV_NAIJA_SECRET_KEY?: string;
  NAV_NAIJA_CLIENT_ID?: string;
  NAV_NAIJA_IMEI_NOS?: string;
  NAV_NAIJA_POLL_INTERVAL_MS: number;
  RIDER_TRACKING_STALE_AFTER_MS: number;
  RIDER_TRACKING_OFFLINE_AFTER_MS: number;
  ROUTING_PROVIDER: "google" | "osrm";
  OSRM_BASE_URL: string;
  ROUTING_TIMEOUT_MS: number;
  PREPARATION_SUGGESTIONS_AI_PROVIDER: "noop" | "pollinations" | "openrouter";
  POLLINATIONS_BASE_URL: string;
  POLLINATIONS_TEXT_MODEL: string;
  POLLINATIONS_API_KEY?: string;
  OPENROUTER_BASE_URL: string;
  OPENROUTER_MODEL: string;
  OPENROUTER_API_KEY?: string;
  PREPARATION_SUGGESTIONS_AI_TIMEOUT_MS: number;
  DATABASE_BACKUP_MAX_ATTACHMENT_MB: number;
  AUDIT_RETENTION_DAYS: number;
}

const base64Key = Joi.string().custom((value: string, helpers) => {
  const decoded = Buffer.from(value, "base64");

  return decoded.length === 32 ? value : helpers.error("string.base64Length");
}, "32-byte base64 key");

const environmentSchema = Joi.object<Environment>({
  NODE_ENV: Joi.string()
    .valid("development", "staging", "test", "production")
    .default("development"),
  DEPLOY_ENV: Joi.string().valid("development", "staging", "production").default("development"),
  PORT: Joi.number().port().default(4000),
  APP_VERSION: Joi.string().default("development"),
  LOG_LEVEL: Joi.string().valid("fatal", "error", "warn", "log", "debug", "verbose").default("log"),
  CORS_ORIGINS: Joi.string().default(
    "http://localhost:3000,http://localhost:5173,http://localhost:5175",
  ),
  CUSTOMER_WEB_URL: Joi.string()
    .uri({ scheme: ["http", "https"] })
    .optional()
    .allow(""),
  DATABASE_URL: Joi.string()
    .uri({ scheme: ["postgres", "postgresql"] })
    .required(),
  DATABASE_SSL: Joi.boolean().truthy("true").falsy("false").default(false),
  REDIS_URL: Joi.string()
    .uri({ scheme: ["redis", "rediss"] })
    .required(),
  SWAGGER_ENABLED: Joi.boolean().truthy("true").falsy("false").default(true),
  PII_ENCRYPTION_KEY: base64Key.required().messages({
    "string.base64Length": "PII_ENCRYPTION_KEY must decode to exactly 32 bytes",
  }),
  PII_HASH_PEPPER: Joi.string().min(32).required(),
  OTP_PEPPER: Joi.string().min(32).required(),
  JWT_SECRET: Joi.string().min(32).required(),
  ACCESS_TOKEN_TTL_SECONDS: Joi.number().integer().min(60).default(900),
  REFRESH_TOKEN_TTL_SECONDS: Joi.number().integer().min(3_600).default(604_800),
  ADMIN_INACTIVITY_TIMEOUT_SECONDS: Joi.number().integer().min(60).default(1_800),
  SMS_PROVIDER: Joi.string().valid("noop", "sling", "termii").default("noop"),
  SLING_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://app.sling.com.ng/api/v1"),
  SLING_API_TOKEN: Joi.when("SMS_PROVIDER", {
    is: "sling",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  SLING_SENDER_ID: Joi.when("SMS_PROVIDER", {
    is: "sling",
    then: Joi.string().min(3).max(11).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  SLING_MESSAGE_TYPE: Joi.string().valid("transactional", "promotional").default("transactional"),
  SLING_TIMEOUT_MS: Joi.number().integer().min(1_000).max(30_000).default(10_000),
  TERMII_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://v3.api.termii.com"),
  TERMII_API_KEY: Joi.when("SMS_PROVIDER", {
    is: "termii",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  TERMII_SENDER_ID: Joi.when("SMS_PROVIDER", {
    is: "termii",
    then: Joi.string().min(3).max(11).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  TERMII_CHANNEL: Joi.string().valid("generic", "dnd").default("generic"),
  TERMII_TIMEOUT_MS: Joi.number().integer().min(1_000).max(30_000).default(10_000),
  EMAIL_PROVIDER: Joi.string().valid("noop", "smtp", "resend").default("noop"),
  SMTP_HOST: Joi.when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.string().min(3).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  SMTP_PORT: Joi.when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.number().port().default(587),
    otherwise: Joi.number().optional(),
  }),
  SMTP_SECURE: Joi.boolean().truthy("true").falsy("false").default(false),
  SMTP_USER: Joi.when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.string().min(3).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  SMTP_PASS: Joi.when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.string().min(1).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  SMTP_FROM: Joi.when("EMAIL_PROVIDER", {
    is: "smtp",
    then: Joi.string().min(3).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  RESEND_API_KEY: Joi.when("EMAIL_PROVIDER", {
    is: "resend",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  RESEND_FROM: Joi.when("EMAIL_PROVIDER", {
    is: "resend",
    then: Joi.string().min(3).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  RESEND_REPLY_TO: Joi.string().email().optional().allow(""),
  MEDIA_PROVIDER: Joi.string().valid("noop", "cloudinary").default("noop"),
  CLOUDINARY_CLOUD_NAME: Joi.when("MEDIA_PROVIDER", {
    is: "cloudinary",
    then: Joi.string().min(2).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  CLOUDINARY_API_KEY: Joi.when("MEDIA_PROVIDER", {
    is: "cloudinary",
    then: Joi.string().min(2).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  CLOUDINARY_API_SECRET: Joi.when("MEDIA_PROVIDER", {
    is: "cloudinary",
    then: Joi.string().min(2).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  CLOUDINARY_FOLDER: Joi.string().min(1).default("rsc"),
  PAYMENT_PROVIDER: Joi.string().valid("local", "paystack", "moment").default("local"),
  PAYSTACK_SECRET_KEY: Joi.when("PAYMENT_PROVIDER", {
    is: "paystack",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  PAYSTACK_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://api.paystack.co"),
  MOMENT_SECRET_KEY: Joi.when("PAYMENT_PROVIDER", {
    is: "moment",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  MOMENT_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://api.momentpay.net"),
  MOMENT_WEBHOOK_SECRET: Joi.when("PAYMENT_PROVIDER", {
    is: "moment",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  MOMENT_WEBHOOK_REPLAY_LOG: Joi.boolean().truthy("true").falsy("false").default(false),
  MOMENT_VISIBLE_PAYMENT_METHODS: Joi.string().default("card"),
  DINEOUT_ACCOUNT_ID: Joi.string().optional().allow(""),
  PLATFORM_COMMISSION_BPS: Joi.number().integer().min(0).max(10_000).default(1_000),
  VAT_BPS: Joi.number().integer().min(0).max(10_000).default(750),
  DELIVERY_FEE_MINOR: Joi.number().integer().min(0).default(1_500_00),
  PUSH_PROVIDER: Joi.string().valid("noop", "firebase").default("noop"),
  FIREBASE_PROJECT_ID: Joi.when("PUSH_PROVIDER", {
    is: "firebase",
    then: Joi.string().min(3).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  FIREBASE_CLIENT_EMAIL: Joi.when("PUSH_PROVIDER", {
    is: "firebase",
    then: Joi.string().email().required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  FIREBASE_PRIVATE_KEY: Joi.string().optional().allow(""),
  FIREBASE_PRIVATE_KEY_BASE64: Joi.string().optional().allow(""),
  ADDRESS_AUTOCOMPLETE_PROVIDER: Joi.string().valid("google", "opencage").default("google"),
  GOOGLE_MAPS_API_KEY: Joi.string().optional().allow(""),
  OPENCAGE_API_KEY: Joi.string().optional().allow(""),
  OPENCAGE_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://api.opencagedata.com/geocode/v1/json"),
  RIDER_TRACKING_PROVIDER: Joi.string().valid("app", "nav_naija").default("nav_naija"),
  RIDER_REQUIRE_APP_AND_TRACKER: Joi.boolean().default(false),
  NAV_NAIJA_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://api.gpsiot.net"),
  NAV_NAIJA_API_KEY: Joi.string().optional().allow(""),
  NAV_NAIJA_SECRET_KEY: Joi.string().optional().allow(""),
  NAV_NAIJA_CLIENT_ID: Joi.string().optional().allow(""),
  NAV_NAIJA_IMEI_NOS: Joi.string()
    .pattern(/^\s*\d+(?:\s*,\s*\d+)*\s*$/)
    .optional()
    .allow(""),
  NAV_NAIJA_POLL_INTERVAL_MS: Joi.number().integer().min(5_000).max(300_000).default(15_000),
  RIDER_TRACKING_STALE_AFTER_MS: Joi.number().integer().min(30_000).max(900_000).default(60_000),
  RIDER_TRACKING_OFFLINE_AFTER_MS: Joi.number()
    .integer()
    .min(60_000)
    .max(1_800_000)
    .default(180_000),
  ROUTING_PROVIDER: Joi.string().valid("google", "osrm").default("osrm"),
  OSRM_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://router.project-osrm.org"),
  ROUTING_TIMEOUT_MS: Joi.number().integer().min(500).max(15_000).default(5_000),
  PREPARATION_SUGGESTIONS_AI_PROVIDER: Joi.string()
    .valid("noop", "pollinations", "openrouter")
    .default("pollinations"),
  POLLINATIONS_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://text.pollinations.ai"),
  POLLINATIONS_TEXT_MODEL: Joi.string().min(1).default("openai"),
  POLLINATIONS_API_KEY: Joi.string().optional().allow(""),
  OPENROUTER_BASE_URL: Joi.string()
    .uri({ scheme: ["https"] })
    .default("https://openrouter.ai/api/v1"),
  OPENROUTER_MODEL: Joi.string().min(1).default("openrouter/free"),
  OPENROUTER_API_KEY: Joi.when("PREPARATION_SUGGESTIONS_AI_PROVIDER", {
    is: "openrouter",
    then: Joi.string().min(10).required(),
    otherwise: Joi.string().optional().allow(""),
  }),
  PREPARATION_SUGGESTIONS_AI_TIMEOUT_MS: Joi.number().integer().min(500).max(10_000).default(4_000),
  DATABASE_BACKUP_MAX_ATTACHMENT_MB: Joi.number().integer().min(1).max(40).default(20),
  AUDIT_RETENTION_DAYS: Joi.number().integer().min(30).max(3_650).default(365),
}).unknown(true);

export function validateEnvironment(config: Record<string, unknown>): Environment {
  const result = environmentSchema.validate(config, {
    abortEarly: false,
    convert: true,
  });

  if (result.error) {
    throw new Error(`Environment validation failed: ${result.error.message}`);
  }

  if (
    (result.value.NODE_ENV === "staging" || result.value.NODE_ENV === "production") &&
    result.value.PAYMENT_PROVIDER === "local"
  ) {
    throw new Error(
      "Environment validation failed: PAYMENT_PROVIDER must be paystack or moment outside development/test",
    );
  }

  if (result.value.PUSH_PROVIDER === "firebase") {
    const privateKey = result.value.FIREBASE_PRIVATE_KEY;
    const privateKeyBase64 = result.value.FIREBASE_PRIVATE_KEY_BASE64;

    if (!privateKey && !privateKeyBase64) {
      throw new Error(
        'Environment validation failed: "FIREBASE_PRIVATE_KEY" or "FIREBASE_PRIVATE_KEY_BASE64" is required when PUSH_PROVIDER=firebase',
      );
    }

    if (privateKey && privateKey.length < 100) {
      throw new Error(
        'Environment validation failed: "FIREBASE_PRIVATE_KEY" length must be at least 100 characters long',
      );
    }

    if (privateKeyBase64) {
      const decoded = Buffer.from(privateKeyBase64, "base64").toString("utf8");

      if (decoded.length < 100) {
        throw new Error(
          'Environment validation failed: "FIREBASE_PRIVATE_KEY_BASE64" must decode to a Firebase private key',
        );
      }
    }
  }

  return result.value;
}
