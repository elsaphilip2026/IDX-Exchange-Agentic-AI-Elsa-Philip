import type { PropertyFilters } from "./property-search-parser";
import { validatePropertyFilters } from "./property-filter-validator";

export interface UserSession extends PropertyFilters {
  lastResults?: any[];
  marketCity?: string;
  marketPeriodMonths?: number;
  lastMarketContext?: boolean;
  semanticDescription?: string;
  conversationStep: number;
  page: number;
}

const sessions = new Map<string, UserSession>();

export function getSession(userId: string): UserSession {
  if (!sessions.has(userId)) {
    sessions.set(userId, {
      conversationStep: 0,
      page: 1,
    });
  }

  return sessions.get(userId)!;
}

export function updateSession(
  userId: string,
  updates: Partial<UserSession>
): UserSession {
  const currentSession = getSession(userId);

  const updatedSession: UserSession = {
    ...currentSession,
    ...updates,
  };

  sessions.set(userId, updatedSession);

  return updatedSession;
}

export function clearSession(userId: string): void {
  sessions.delete(userId);
}

export function getSessionPropertyFilters(
  session: UserSession
): PropertyFilters {
  const {
    lastResults,
    marketCity,
    marketPeriodMonths,
    lastMarketContext,
    semanticDescription,
    conversationStep,
    page,
    ...filters
  } = session;

  return validatePropertyFilters(filters);
}
