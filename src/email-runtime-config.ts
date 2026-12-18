import type {
  ConversationalEmailDependencies,
} from "./conversational-email-workflow";

import type { EmailTransport } from "./email-types";

import {
  createSecureEmailTransport,
  readEmailTransportConfig,
  validateEmailTransportConfig,
} from "./email-transport";

export type EmailRuntimeMode =
  | "disabled"
  | "simulated"
  | "live";

export type EmailRuntimeDependencies = Omit<
  ConversationalEmailDependencies,
  "orchestrate"
>;

const OWNER_PATTERN = /^whatsapp:[a-f0-9]{64}$/;

const RECIPIENT_PATTERN =
  /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

export function readEmailRuntimeMode(
  env: NodeJS.ProcessEnv = process.env
): EmailRuntimeMode {
  const mode = env.IDX_EMAIL_MODE?.trim() ?? "disabled";

  if (
    mode === "disabled" ||
    mode === "simulated" ||
    mode === "live"
  ) {
    return mode;
  }

  throw new Error("Invalid email runtime mode.");
}

export function readEmailRecipientAllowlist(
  env: NodeJS.ProcessEnv = process.env
): Map<string, Set<string>> {
  const raw = env.IDX_EMAIL_ALLOWED_RECIPIENTS;
  const allowed = new Map<string, Set<string>>();

  if (raw === undefined) {
    return allowed;
  }

  if (raw.length > 65536) {
    throw new Error("Email allowlist exceeds size limit.");
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Invalid email recipient configuration.");
  }

  if (
    !parsed ||
    typeof parsed !== "object" ||
    Array.isArray(parsed)
  ) {
    throw new Error("Invalid email recipient configuration.");
  }

  const entries = Object.entries(parsed);

  if (entries.length > 100) {
    throw new Error("Too many email owners.");
  }

  for (const [owner, recipients] of entries) {
    if (!OWNER_PATTERN.test(owner)) {
      throw new Error("Invalid email owner configuration.");
    }

    if (
      !Array.isArray(recipients) ||
      recipients.length === 0 ||
      recipients.length > 20
    ) {
      throw new Error("Invalid recipient list.");
    }

    const validated = new Set<string>();

    for (const recipient of recipients) {
      if (
        typeof recipient !== "string" ||
        recipient.length > 254 ||
        /[\r\n]/.test(recipient) ||
        !RECIPIENT_PATTERN.test(recipient)
      ) {
        throw new Error("Invalid authorized recipient.");
      }

      validated.add(recipient);
    }

    allowed.set(owner, validated);
  }

  return allowed;
}

export function isEmailRecipientAllowed(
  allowed: ReadonlyMap<string, ReadonlySet<string>>,
  ownerId: string,
  recipient: string
): boolean {
  if (
    !OWNER_PATTERN.test(ownerId) ||
    typeof recipient !== "string" ||
    recipient.length > 254 ||
    /[\r\n]/.test(recipient) ||
    !RECIPIENT_PATTERN.test(recipient)
  ) {
    return false;
  }

  return allowed.get(ownerId)?.has(recipient) === true;
}

export function createSimulatedEmailTransport(): EmailTransport {
  return {
    deliveryMode: "simulated",

    async sendMail(message) {
      return {
        accepted: [message.to],
        rejected: [],
        simulated: true,
      };
    },
  };
}

export function createEmailRuntimeDependencies(
  env: NodeJS.ProcessEnv = process.env
): EmailRuntimeDependencies | undefined {
  const mode = readEmailRuntimeMode(env);

  if (mode === "disabled") {
    return undefined;
  }

  const allowed = readEmailRecipientAllowlist(env);

  if (allowed.size === 0) {
    throw new Error("Email recipient authorization is not configured.");
  }

  if (mode === "live") {
    validateEmailTransportConfig(
      readEmailTransportConfig(env)
    );
  }

  return {
    deliveryMode: mode,

    isRecipientAllowed: (ownerId, recipient) =>
      isEmailRecipientAllowed(allowed, ownerId, recipient),

    createTransport: () => {
      if (mode === "simulated") {
        return createSimulatedEmailTransport();
      }

      return createSecureEmailTransport(env);
    },
  };
}
