export interface MarketPeriodResult {
  months: number;
  explicit: boolean;
  valid: boolean;
}

const numberWords: Record<string, number> = {
  zero: 0,
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

export function parseMarketPeriod(
  message: string
): MarketPeriodResult {
  const text = message.toLowerCase().trim();

  const match = text.match(
    /\b(?:last|past|previous|over|for)\s+(?:the\s+)?(-?\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s+(months?|years?)\b/i
  );

  if (match) {
    const rawValue = match[1];

    const value =
      numberWords[rawValue] ?? Number(rawValue);

    const months = match[2].startsWith("year")
      ? value * 12
      : value;

    return {
      months,
      explicit: true,
      valid:
        Number.isInteger(months) &&
        months >= 1 &&
        months <= 60,
    };
  }

  if (/\b(?:last|past|previous)\s+year\b/i.test(text)) {
    return {
      months: 12,
      explicit: true,
      valid: true,
    };
  }

  if (/\b(?:last|past|previous)\s+month\b/i.test(text)) {
    return {
      months: 1,
      explicit: true,
      valid: true,
    };
  }

  return {
    months: 12,
    explicit: false,
    valid: true,
  };
}
