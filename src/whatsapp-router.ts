import { Router } from "express";
import { timingSafeEqual } from "node:crypto";
import { onWhatsAppMessage } from "./whatsapp-handler";
import { normalizeWhatsAppUserId } from "./whatsapp-session-manager";

export const whatsappRouter = Router();

function isAuthorized(
  authorization: string | undefined
): boolean {
  const token = process.env.IDX_WHATSAPP_API_TOKEN;

  if (!token || token.length < 32 || !authorization) {
    return false;
  }

  const expected = Buffer.from(`Bearer ${token}`);
  const received = Buffer.from(authorization);

  return (
    expected.length === received.length &&
    timingSafeEqual(expected, received)
  );
}

whatsappRouter.post("/", async (req, res) => {
  try {
    // Fail closed when authentication is not configured.
    if (
      !process.env.IDX_WHATSAPP_API_TOKEN ||
      process.env.IDX_WHATSAPP_API_TOKEN.length < 32
    ) {
      return res.status(503).json({
        success: false,
        route: "whatsapp-unavailable",
        reply: "WhatsApp integration is not configured.",
      });
    }

    // Authenticate the calling integration.
    if (!isAuthorized(req.get("authorization"))) {
      return res.status(401).json({
        success: false,
        route: "unauthorized",
        reply: "Unauthorized request.",
      });
    }

    const { message, userId, channel, chatType } =
      req.body ?? {};

    // Restrict this endpoint to direct WhatsApp messages.
    if (channel !== "whatsapp" || chatType !== "direct") {
      return res.status(400).json({
        success: false,
        route: "unsupported-channel",
        reply: "Only direct WhatsApp messages are supported.",
      });
    }

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 8000
    ) {
      return res.status(400).json({
        success: false,
        route: "invalid-message",
        reply: "Please provide a valid real estate question.",
      });
    }

    if (typeof userId !== "string") {
      return res.status(400).json({
        success: false,
        route: "invalid-sender",
        reply: "A valid WhatsApp sender is required.",
      });
    }

    let normalizedUserId: string;

    try {
      normalizedUserId =
        normalizeWhatsAppUserId(userId);
    } catch {
      return res.status(400).json({
        success: false,
        route: "invalid-sender",
        reply: "Invalid WhatsApp sender identifier.",
      });
    }

    // Keep live access disabled until explicitly configured.
    const allowedUsers = (
      process.env.IDX_WHATSAPP_ALLOWED_USERS ?? ""
    )
      .split(",")
      .map(value => value.trim())
      .filter(Boolean);

    if (!allowedUsers.includes(normalizedUserId)) {
      return res.status(403).json({
        success: false,
        route: "sender-not-allowed",
        reply: "This sender is not authorized.",
      });
    }

    const result = await onWhatsAppMessage(
      message,
      normalizedUserId
    );

    return res.status(200).json(result);

  } catch {
    console.error("WhatsApp API request failed.");

    return res.status(500).json({
      success: false,
      route: "whatsapp-api-error",
      reply: "Sorry, I hit an issue. Please try again.",
    });
  }
});
