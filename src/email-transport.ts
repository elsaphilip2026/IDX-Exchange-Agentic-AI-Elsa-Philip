import { isEmailAcceptanceConfirmed } from "./email-delivery-validator";
import nodemailer from "nodemailer";
import type { EmailTransport } from "./email-types";

export interface EmailTransportConfig {
  enabled: boolean;
  user: string;
  password: string;
}

export function readEmailTransportConfig(
  env: NodeJS.ProcessEnv = process.env
): EmailTransportConfig {
  return {
    enabled: env.EMAIL_SEND_ENABLED === "true",
    user: env.EMAIL_USER?.trim() ?? "",
    password: env.EMAIL_PASSWORD ?? "",
  };
}

export function validateEmailTransportConfig(
  config: EmailTransportConfig
): void {
  if (!config.enabled) {
    throw new Error("Live email delivery is disabled.");
  }

  if (!config.user || !config.password.trim()) {
    throw new Error("Email credentials are not configured.");
  }

  if (!/^[^\s@,<>]+@[^\s@,<>]+\.[^\s@,<>]+$/.test(config.user)) {
    throw new Error("Invalid email sender configuration.");
  }
}

export function createSecureEmailTransport(
  env: NodeJS.ProcessEnv = process.env
): EmailTransport {
  const config = readEmailTransportConfig(env);

  validateEmailTransportConfig(config);

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: config.user,
      pass: config.password,
    },
    tls: {
      rejectUnauthorized: true,
      minVersion: "TLSv1.2",
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,
    logger: false,
    debug: false,
    disableFileAccess: true,
    disableUrlAccess: true,
  });

  return {
    deliveryMode: "live",
    async sendMail(message) {
      const result = await transporter.sendMail({
        from: config.user,
        to: message.to,
        subject: message.subject,
        text: message.text,
      });

      if (!isEmailAcceptanceConfirmed(result, message.to)) {
        throw new Error("Email acceptance could not be confirmed.");
      }

      return result;
    },
  };
}
