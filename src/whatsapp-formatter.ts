import type { OrchestratorResult } from "./orchestrator";

const SECTION_HEADINGS = new Set([
  "COMBINED REAL ESTATE REPORT",
  "PROPERTY SEARCH RESULTS",
  "MARKET ANALYSIS",
  "PROPERTY RECOMMENDATIONS",
  "REAL ESTATE KNOWLEDGE",
  "SIMILAR PROPERTY RECOMMENDATIONS",
  "EMAIL DRAFT",
  "MONTHLY PRICE TRENDS",
  "PRICE TREND ASSESSMENT",
  "DATA COVERAGE",
  "DATA LIMITATIONS",
  "MARKET OVERVIEW",
  "DATA COVERAGE AND LIMITATIONS",
]);

function bold(value: string): string {
  return `*${value}*`;
}

function formatLine(line: string): string {
  const trimmed = line.trim();

  if (!trimmed) {
    return "";
  }

  // Preserve existing WhatsApp bold formatting.
  if (/^\*[^*].*\*$/.test(trimmed)) {
    return trimmed;
  }

  // Convert Markdown headings into WhatsApp bold.
  const heading = trimmed.match(/^#{1,6}\s+(.+)$/);

  if (heading) {
    return bold(heading[1].replace(/\*\*/g, ""));
  }

  // Highlight known report headings.
  const headingText = trimmed
    .replace(/^\d+\.\s+/, "")
    .replace(/^📈\s*/, "");

  if (SECTION_HEADINGS.has(headingText)) {
    return bold(trimmed);
  }

  // Highlight property search and comparison titles.
  if (
    /^(?:🏠|🏡)\s+(?:Matching Properties|AI-Ranked Properties|Property Comparison)/i
      .test(trimmed)
  ) {
    return bold(trimmed);
  }

  // Highlight market report titles.
  if (/^📊\s+.+Housing Market Report$/i.test(trimmed)) {
    return bold(trimmed);
  }

  // Highlight numbered property addresses.
  if (/^\d+\.\s+.+,\s+.+$/.test(trimmed)) {
    return bold(trimmed);
  }

  // Convert Markdown bold into WhatsApp bold.
  return line.replace(/\*\*([^*\n]+)\*\*/g, "*$1*");
}

export function formatForWhatsApp(
  result: OrchestratorResult
): string {
  const reply = result.reply?.trim();

  if (!reply) {
    return "No results found.";
  }

  return reply
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map(formatLine)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
