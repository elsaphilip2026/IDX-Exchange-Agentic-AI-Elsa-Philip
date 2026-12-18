import {
  classifyIntent,
  type IntentClassification,
} from "./intent-classifier";

import { getSession } from "./session-memory";

import {
  extractSemanticDescription,
  shouldClearSemanticDescription,
} from "./semantic-preference-parser";

import { parseMarketPeriod } from "./market-period-parser";
import { validatePropertyCity } from "./property-city-validator";

export async function classifyWithContext(
  query: string,
  userId: string
): Promise<IntentClassification> {

  const classification = classifyIntent(query);

  // Preserve recognized intents.
  if (classification.intent !== "unknown") {
    return classification;
  }

  const session = getSession(userId);
  const message = query.trim();

  // Recognize reporting-period follow-ups after market analysis.
  const period = parseMarketPeriod(message);

  if (
    session.lastMarketContext &&
    session.marketCity &&
    period.explicit &&
    /^(?:(?:what|how) about\s+)?(?:the\s+)?(?:last|past|previous|over|for)\s+(?:the\s+)?(?:(?:-?\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+)?(?:months?|years?)[.!?]*$/i.test(message)
  ) {
    return {
      intent: "market",
      agents: ["market"],
    };
  }

  // Recognize semantic preference follow-ups.
  if (
    session.city &&
    (
      shouldClearSemanticDescription(message) ||
      (
        extractSemanticDescription(message) &&
        /^(?:i prefer|i like|i want|i would like|with|preferably|must have|looking for)\b/i.test(message)
      )
    )
  ) {
    return {
      intent: "search",
      agents: ["search"],
    };
  }

  // Recognize standalone city names.
  if (/^[A-Za-z][A-Za-z .'-]*$/.test(message)) {
    const city = await validatePropertyCity(message);

    if (city) {
      return {
        intent: "search",
        agents: ["search"],
      };
    }
  }

  // Recognize short market follow-up questions.
  if (
    session.city &&
    /^(?:how is the market|how are prices|market update|market report|market trends)[.!?]*$/i.test(message)
  ) {
    return {
      intent: "market",
      agents: ["market"],
    };
  }

  // Preserve unknown intent for unsupported requests.
  return classification;
}
