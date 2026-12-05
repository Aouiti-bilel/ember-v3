import "server-only";

import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import type { Logger } from "@better-auth/core/env";
import { prisma } from "@/lib/prisma";

type AuthEnvironment = Readonly<Partial<Record<"BETTER_AUTH_SECRET" | "BETTER_AUTH_URL" | "NODE_ENV" | "VERCEL" | "VERCEL_ENV" | "VERCEL_PROJECT_ID" | "VERCEL_GIT_COMMIT_REF", string>>>;

const PREVIEW_ORIGIN = "https://ember-v3-preview-git-preview-aouitibilels-projects.vercel.app";

function requiredEnvironment(name: "BETTER_AUTH_SECRET" | "BETTER_AUTH_URL", environment: AuthEnvironment) {
  const value = environment[name]?.trim();
  if (!value) throw new Error(`${name} must be configured before authentication can start.`);
  return value;
}

export function readAuthEnvironment(environment: AuthEnvironment = process.env) {
  const secret = requiredEnvironment("BETTER_AUTH_SECRET", environment);
  if (secret.length < 32) throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters.");

  const configuredBaseURL = requiredEnvironment("BETTER_AUTH_URL", environment);
  let parsedBaseURL: URL;
  try {
    parsedBaseURL = new URL(configuredBaseURL);
  } catch {
    throw new Error("BETTER_AUTH_URL must be an absolute HTTP or HTTPS origin.");
  }
  if (!/^https?:$/.test(parsedBaseURL.protocol) || parsedBaseURL.pathname !== "/" || parsedBaseURL.search || parsedBaseURL.hash) {
    throw new Error("BETTER_AUTH_URL must be an HTTP or HTTPS origin without a path, query, or fragment.");
  }
  if (environment.NODE_ENV === "production" && parsedBaseURL.protocol !== "https:") {
    throw new Error("BETTER_AUTH_URL must use HTTPS in production.");
  }

  const baseURL = parsedBaseURL.origin;
  const trustedOrigins = [baseURL];
  if (
    environment.VERCEL === "1" &&
    environment.VERCEL_ENV === "preview" &&
    environment.VERCEL_PROJECT_ID === "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo" &&
    environment.VERCEL_GIT_COMMIT_REF === "preview" &&
    !trustedOrigins.includes(PREVIEW_ORIGIN)
  ) {
    trustedOrigins.push(PREVIEW_ORIGIN);
  }

  return { secret, baseURL, trustedOrigins };
}

function initializeAuth(transaction = false, logger?: Logger) {
  const { secret, baseURL, trustedOrigins } = readAuthEnvironment();

  return betterAuth({
    appName: "Ember",
    baseURL,
    secret,
    trustedOrigins,
    database: prismaAdapter(prisma, { provider: "postgresql", transaction }),
    ...(logger ? { logger } : {}),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      requireEmailVerification: false,
    },
    session: {
      expiresIn: 60 * 60 * 12,
      updateAge: 60 * 60 * 2,
      storeSessionInDatabase: true,
      cookieCache: { enabled: false },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: process.env.EMBER_E2E_RUN_ID ? 100 : 5 },
        ...(process.env.EMBER_E2E_RUN_ID ? { "/get-session": { window: 60, max: 2_000 } } : {}),
      },
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
      ipAddress: { ipAddressHeaders: [] },
    },
  });

}

type AuthInstance = ReturnType<typeof initializeAuth>;
let authInstance: AuthInstance | undefined;

export function getAuth(): AuthInstance {
  authInstance ??= initializeAuth();
  return authInstance;
}

/** A transaction-enabled instance for the guarded local provisioning script only. */
export function getLocalProvisioningAuth(logger?: Logger): AuthInstance {
  if (process.env.EMBER_LOCAL_PROVISIONING !== "1" || process.env.NODE_ENV !== "development") {
    throw new Error("Local account provisioning is available only from the guarded development script.");
  }
  return initializeAuth(true, logger);
}

/** Temporary, deployment-identity-guarded Preview credential reset only. */
export function getPreviewCredentialResetAuth(): AuthInstance {
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.VERCEL !== "1" ||
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_PROJECT_ID !== "prj_nuMevJ9azbkL9nuNp3hmnaaaWhNo" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "preview"
  ) {
    throw new Error("Preview credential reset is restricted to the verified Preview deployment.");
  }
  return initializeAuth(true);
}
