import { createHash } from "node:crypto";
import {
  getSession,
  clearSession,
  type UserSession,
} from "./session-memory";

export function normalizeWhatsAppUserId(
  userId: string
): string {
  const value = userId.trim();

  if (!value) {
    throw new Error("WhatsApp user ID is required.");
  }

  // Accept phone numbers and phone-based WhatsApp JIDs.
  const phone = value
    .replace(/@(?:s\.whatsapp\.net|c\.us)$/i, "")
    .replace(/[\s()+-]/g, "");

  if (!/^[1-9]\d{6,14}$/.test(phone)) {
    throw new Error("Invalid WhatsApp user ID.");
  }

  return phone;
}

export function getWhatsAppSessionId(
  userId: string
): string {
  const normalizedId = normalizeWhatsAppUserId(userId);

  const hash = createHash("sha256")
    .update(normalizedId)
    .digest("hex");

  return `whatsapp:${hash}`;
}

export function getWhatsAppSession(
  userId: string
): UserSession {
  return getSession(getWhatsAppSessionId(userId));
}

export function resetWhatsAppSession(
  userId: string
): void {
  clearSession(getWhatsAppSessionId(userId));
}
