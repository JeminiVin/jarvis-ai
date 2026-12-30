
export type Intent =
  | "greeting"
  | "identity"
  | "time"
  | "date"
  | "thanks"
  | "calculation"
  | "help"
  | "remember"
  | "recall"
  | "forget"
  | "unknown";

export function detectIntent(message: string): Intent {
  const text = message.toLowerCase().trim();

  if (/^(hi|hello|hey|good morning|good evening)\b/.test(text)) {
    return "greeting";
  }

  if (/\b(who are you|your name|what are you)\b/.test(text)) {
    return "identity";
  }

  if (/\b(what time|current time|time is it)\b/.test(text)) {
    return "time";
  }

  if (/\b(what date|today's date|current date)\b/.test(text)) {
    return "date";
  }

  if (/\b(thank you|thanks|thx)\b/.test(text)) {
    return "thanks";
  }

  if (/\b(help|what can you do|commands)\b/.test(text)) {
    return "help";
  }

  if (/\b(remember|save this|note that|store this)\b/.test(text)) {
    return "remember";
  }

  if (/\b(what do you remember|recall|tell me what you know)\b/.test(text)) {
    return "recall";
  }

  if (/\b(forget|delete this memory|remove this memory)\b/.test(text)) {
    return "forget";
  }

  if (/^[\d\s+\-*/().]+$/.test(text)) {
    return "calculation";
  }

  return "unknown";
}
