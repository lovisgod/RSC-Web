export interface ApplicationConfig {
  app: {
    environment: string;
    deploymentEnvironment: string;
    port: number;
    version: string;
    corsOrigins: string[];
    customerWebUrl: string;
    swaggerEnabled: boolean;
  };
  database: {
    url: string;
    ssl: boolean;
  };
  redis: {
    url: string;
  };
  audit: {
    retentionDays: number;
  };
  security: {
    piiEncryptionKey: string;
    piiHashPepper: string;
    otpPepper: string;
    jwtSecret: string;
    accessTokenTtlSeconds: number;
    refreshTokenTtlSeconds: number;
    adminInactivityTimeoutSeconds: number;
  };
  sms: {
    provider: "noop" | "sling" | "termii";
    sling: {
      baseUrl: string;
      apiToken: string;
      senderId: string;
      type: "transactional" | "promotional";
      timeoutMs: number;
    };
    termii: {
      baseUrl: string;
      apiKey: string;
      senderId: string;
      channel: "generic" | "dnd";
      timeoutMs: number;
    };
  };
  email: {
    provider: "noop" | "smtp" | "resend";
    smtp: {
      host: string;
      port: number;
      secure: boolean;
      user: string;
      pass: string;
      from: string;
    };
    resend: {
      apiKey: string;
      from: string;
      replyTo: string;
    };
  };
  media: {
    provider: "noop" | "cloudinary";
    cloudinary: {
      cloudName: string;
      apiKey: string;
      apiSecret: string;
      folder: string;
    };
  };
  payments: {
    provider: "local" | "paystack" | "moment";
    paystack: {
      secretKey: string;
      baseUrl: string;
    };
    moment: {
      secretKey: string;
      baseUrl: string;
      webhookSecret: string;
      webhookReplayLog: boolean;
      dineoutAccountId: string;
      visiblePaymentMethods: string[];
    };
    platformCommissionBps: number;
    vatBps: number;
    deliveryFeeMinor: number;
  };
  push: {
    provider: "noop" | "firebase";
    firebase: {
      projectId: string;
      clientEmail: string;
      privateKey: string;
    };
  };
  addressAutocomplete: {
    provider: "google" | "opencage";
    google: {
      apiKey: string;
    };
    opencage: {
      apiKey: string;
      baseUrl: string;
    };
  };
  riderTracking: {
    provider: "app" | "nav_naija";
    requireAppAndTrackerForAssignment: boolean;
    pollIntervalMs: number;
    staleAfterMs: number;
    offlineAfterMs: number;
    navNaija: {
      baseUrl: string;
      apiKey: string;
      secretKey: string;
      clientId: string;
      imeiNos: number[];
    };
  };
  routing: {
    provider: "google" | "osrm";
    googleApiKey: string;
    osrmBaseUrl: string;
    timeoutMs: number;
  };
  preparationSuggestionsAi: {
    provider: "noop" | "pollinations" | "openrouter";
    baseUrl: string;
    model: string;
    apiKey: string;
    timeoutMs: number;
  };
}

function parseOrigins(value: string): string[] {
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function resolveFirebasePrivateKey(): string {
  if (process.env.FIREBASE_PRIVATE_KEY) {
    return process.env.FIREBASE_PRIVATE_KEY.replaceAll("\\n", "\n");
  }

  if (process.env.FIREBASE_PRIVATE_KEY_BASE64) {
    return Buffer.from(process.env.FIREBASE_PRIVATE_KEY_BASE64, "base64").toString("utf8");
  }

  return "";
}

export default function configuration(): ApplicationConfig {
  const corsOrigins = parseOrigins(
    process.env.CORS_ORIGINS ?? "http://localhost:3000,http://localhost:5173,http://localhost:5175",
  );

  return {
    app: {
      environment: process.env.NODE_ENV ?? "development",
      deploymentEnvironment: process.env.DEPLOY_ENV ?? "development",
      port: Number(process.env.PORT ?? 4000),
      version: process.env.APP_VERSION ?? "development",
      corsOrigins,
      customerWebUrl: (
        process.env.CUSTOMER_WEB_URL ??
        corsOrigins[0] ??
        "http://localhost:3000"
      ).replace(/\/$/, ""),
      swaggerEnabled: process.env.SWAGGER_ENABLED !== "false",
    },
    database: {
      url: process.env.DATABASE_URL ?? "",
      ssl: process.env.DATABASE_SSL === "true",
    },
    redis: {
      url: process.env.REDIS_URL ?? "",
    },
    audit: {
      retentionDays: Number(process.env.AUDIT_RETENTION_DAYS ?? 365),
    },
    security: {
      piiEncryptionKey: process.env.PII_ENCRYPTION_KEY ?? "",
      piiHashPepper: process.env.PII_HASH_PEPPER ?? "",
      otpPepper: process.env.OTP_PEPPER ?? "",
      jwtSecret: process.env.JWT_SECRET ?? "",
      accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900),
      refreshTokenTtlSeconds: Number(process.env.REFRESH_TOKEN_TTL_SECONDS ?? 604_800),
      adminInactivityTimeoutSeconds: Number(process.env.ADMIN_INACTIVITY_TIMEOUT_SECONDS ?? 1_800),
    },
    sms: {
      provider:
        process.env.SMS_PROVIDER === "sling"
          ? "sling"
          : process.env.SMS_PROVIDER === "termii"
            ? "termii"
            : "noop",
      sling: {
        baseUrl: (process.env.SLING_BASE_URL ?? "https://app.sling.com.ng/api/v1").replace(
          /\/$/,
          "",
        ),
        apiToken: process.env.SLING_API_TOKEN ?? "",
        senderId: process.env.SLING_SENDER_ID ?? "",
        type: process.env.SLING_MESSAGE_TYPE === "promotional" ? "promotional" : "transactional",
        timeoutMs: Number(process.env.SLING_TIMEOUT_MS ?? 10_000),
      },
      termii: {
        baseUrl: (process.env.TERMII_BASE_URL ?? "https://v3.api.termii.com").replace(/\/$/, ""),
        apiKey: process.env.TERMII_API_KEY ?? "",
        senderId: process.env.TERMII_SENDER_ID ?? "",
        channel: process.env.TERMII_CHANNEL === "dnd" ? "dnd" : "generic",
        timeoutMs: Number(process.env.TERMII_TIMEOUT_MS ?? 10_000),
      },
    },
    email: {
      provider:
        process.env.EMAIL_PROVIDER === "smtp"
          ? "smtp"
          : process.env.EMAIL_PROVIDER === "resend"
            ? "resend"
            : "noop",
      smtp: {
        host: process.env.SMTP_HOST ?? "smtp.gmail.com",
        port: Number(process.env.SMTP_PORT ?? 587),
        secure: process.env.SMTP_SECURE === "true",
        user: process.env.SMTP_USER ?? "",
        pass: process.env.SMTP_PASS ?? "",
        from: process.env.SMTP_FROM ?? "DineOutNG <noreply@dineout.ng>",
      },
      resend: {
        apiKey: process.env.RESEND_API_KEY ?? "",
        from: process.env.RESEND_FROM ?? "DineOutNG <onboarding@resend.dev>",
        replyTo: process.env.RESEND_REPLY_TO ?? "",
      },
    },
    media: {
      provider: process.env.MEDIA_PROVIDER === "cloudinary" ? "cloudinary" : "noop",
      cloudinary: {
        cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? "",
        apiKey: process.env.CLOUDINARY_API_KEY ?? "",
        apiSecret: process.env.CLOUDINARY_API_SECRET ?? "",
        folder: process.env.CLOUDINARY_FOLDER ?? "rsc",
      },
    },
    payments: {
      provider: (process.env.PAYMENT_PROVIDER as "paystack" | "moment" | "local") ?? "local",
      paystack: {
        secretKey: process.env.PAYSTACK_SECRET_KEY ?? "",
        baseUrl: (process.env.PAYSTACK_BASE_URL ?? "https://api.paystack.co").replace(/\/$/, ""),
      },
      moment: {
        secretKey: process.env.MOMENT_SECRET_KEY ?? "",
        baseUrl: (process.env.MOMENT_BASE_URL ?? "https://api.momentpay.net").replace(/\/$/, ""),
        webhookSecret: process.env.MOMENT_WEBHOOK_SECRET ?? "",
        webhookReplayLog: process.env.MOMENT_WEBHOOK_REPLAY_LOG === "true",
        dineoutAccountId:
          process.env.DINEOUT_ACCOUNT_ID ?? process.env.MOMENT_DINEOUT_ACCOUNT_ID ?? "",
        visiblePaymentMethods: parseVisiblePaymentMethods(
          process.env.MOMENT_VISIBLE_PAYMENT_METHODS ?? "card",
        ),
      },
      platformCommissionBps: Number(process.env.PLATFORM_COMMISSION_BPS ?? 1_000),
      vatBps: Number(process.env.VAT_BPS ?? 750),
      deliveryFeeMinor: Number(process.env.DELIVERY_FEE_MINOR ?? 1_500_00),
    },
    push: {
      provider: process.env.PUSH_PROVIDER === "firebase" ? "firebase" : "noop",
      firebase: {
        projectId: process.env.FIREBASE_PROJECT_ID ?? "",
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL ?? "",
        privateKey: resolveFirebasePrivateKey(),
      },
    },
    addressAutocomplete: {
      provider: process.env.ADDRESS_AUTOCOMPLETE_PROVIDER === "opencage" ? "opencage" : "google",
      google: {
        apiKey: process.env.GOOGLE_MAPS_API_KEY ?? "",
      },
      opencage: {
        apiKey: process.env.OPENCAGE_API_KEY ?? process.env.NEXT_GEOCODE_KEY ?? "",
        baseUrl: (
          process.env.OPENCAGE_BASE_URL ?? "https://api.opencagedata.com/geocode/v1/json"
        ).replace(/\/$/, ""),
      },
    },
    riderTracking: {
      provider: process.env.RIDER_TRACKING_PROVIDER === "app" ? "app" : "nav_naija",
      requireAppAndTrackerForAssignment: process.env.RIDER_REQUIRE_APP_AND_TRACKER === "true",
      pollIntervalMs: Number(process.env.NAV_NAIJA_POLL_INTERVAL_MS ?? 15_000),
      staleAfterMs: Number(process.env.RIDER_TRACKING_STALE_AFTER_MS ?? 60_000),
      offlineAfterMs: Number(process.env.RIDER_TRACKING_OFFLINE_AFTER_MS ?? 180_000),
      navNaija: {
        baseUrl: (process.env.NAV_NAIJA_BASE_URL ?? "https://api.gpsiot.net").replace(/\/$/, ""),
        apiKey: process.env.NAV_NAIJA_API_KEY ?? "",
        secretKey: process.env.NAV_NAIJA_SECRET_KEY ?? "",
        clientId: process.env.NAV_NAIJA_CLIENT_ID ?? "",
        imeiNos: (process.env.NAV_NAIJA_IMEI_NOS ?? "")
          .split(",")
          .map((value) => Number(value.trim()))
          .filter((value) => Number.isSafeInteger(value) && value > 0),
      },
    },
    routing: {
      provider: process.env.ROUTING_PROVIDER === "google" ? "google" : "osrm",
      googleApiKey: process.env.GOOGLE_MAPS_API_KEY ?? "",
      osrmBaseUrl: (process.env.OSRM_BASE_URL ?? "https://router.project-osrm.org").replace(
        /\/$/,
        "",
      ),
      timeoutMs: Number(process.env.ROUTING_TIMEOUT_MS ?? 5_000),
    },
    preparationSuggestionsAi: preparationSuggestionsAiConfig(),
  };
}

function preparationSuggestionsAiConfig(): ApplicationConfig["preparationSuggestionsAi"] {
  const provider =
    process.env.PREPARATION_SUGGESTIONS_AI_PROVIDER === "noop"
      ? "noop"
      : process.env.PREPARATION_SUGGESTIONS_AI_PROVIDER === "openrouter"
        ? "openrouter"
        : "pollinations";

  if (provider === "openrouter") {
    return {
      provider,
      baseUrl: (process.env.OPENROUTER_BASE_URL ?? "https://openrouter.ai/api/v1").replace(
        /\/$/,
        "",
      ),
      model: process.env.OPENROUTER_MODEL ?? "openrouter/free",
      apiKey: process.env.OPENROUTER_API_KEY ?? "",
      timeoutMs: Number(process.env.PREPARATION_SUGGESTIONS_AI_TIMEOUT_MS ?? 4_000),
    };
  }

  return {
    provider,
    baseUrl: (process.env.POLLINATIONS_BASE_URL ?? "https://text.pollinations.ai").replace(
      /\/$/,
      "",
    ),
    model: process.env.POLLINATIONS_TEXT_MODEL ?? "openai",
    apiKey: process.env.POLLINATIONS_API_KEY ?? "",
    timeoutMs: Number(process.env.PREPARATION_SUGGESTIONS_AI_TIMEOUT_MS ?? 4_000),
  };
}

function parseVisiblePaymentMethods(value: string): string[] {
  const methods = value
    .split(",")
    .map((method) => method.trim().toLowerCase())
    .filter(Boolean);

  return methods.length > 0 ? methods : ["card"];
}
