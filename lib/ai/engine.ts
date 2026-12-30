
import { detectIntent } from "./intents";

interface UserMemory {
  userName?: string;
}

interface KnowledgeMemory {
  _id?: string;
  fact: string;
  category?: string;
  keywords?: string[];
}

export interface EvolutionContext {
  approvedRules: string[];
  totalRules: number;
}

export function processMessage(
  message: string,
  memory: UserMemory = {},
  knowledge: KnowledgeMemory[] = [],
  evolution: EvolutionContext = {
    approvedRules: [],
    totalRules: 0,
  }
): string {
  const text = message.trim();

  if (!text) {
    return "Please tell me something. I am listening.";
  }

  // Remember user's name
  const nameMatch = text.match(
    /(?:my name is|call me|i am)\s+([a-zA-Z ]{2,40})/i
  );

  if (nameMatch) {
    const name = nameMatch[1].trim();

    return `Nice to meet you, ${name}! I will remember your name.`;
  }

  const intent = detectIntent(text);

  switch (intent) {
    case "greeting":
      return memory.userName
        ? `Hello ${memory.userName}! Good to see you again. How can I help you today?`
        : "Hello! I am JARVIS. May I know your name?";

    case "identity":
      return "I am JARVIS, your personal intelligent assistant.";

    case "time":
      return `The current time is ${new Date().toLocaleTimeString(
        "en-IN",
        { timeZone: "Asia/Kolkata" }
      )}.`;

    case "date":
      return `Today's date is ${new Date().toLocaleDateString(
        "en-IN",
        {
          timeZone: "Asia/Kolkata",
          dateStyle: "full",
        }
      )}.`;

    case "thanks":
      return "You are welcome! Always happy to help.";

    case "calculation":
      return calculate(text);

    case "remember": {
      const fact = text.replace(
        /^(jarvis[\s,:-]*)?(please\s+)?(remember|save this|note that|store this)\s*/i,
        ""
      ).trim();

      if (!fact || fact === text) {
        return "Please tell me what you want me to remember.";
      }

      return `I understand. I will save this to your memory: ${fact}`;
    }

    case "recall": {
      if (knowledge.length === 0) {
        return "I don't have any saved knowledge yet. Tell me something to remember!";
      }

      const facts = knowledge
        .slice(0, 10)
        .map((item, index) => `${index + 1}. ${item.fact}`)
        .join("\n");

      return `Here is what I remember:\n${facts}`;
    }

    case "forget": {
      if (knowledge.length === 0) {
        return "There are no saved memories to remove.";
      }

      return "I can help remove a saved memory. Please specify which information you want me to forget.";
    }

    case "help":
      if (hasClarificationRule(evolution)) {
        return "I am not completely sure what you need help with. Could you explain your project and what specific guidance you are looking for?";
      }

      return "I can greet you, remember information, recall saved knowledge, tell you the time and date, perform basic calculations and execute supported commands.";

    default:
      return handleUnknownIntent(evolution);
  }
}

// Check whether an approved clarification rule exists
function hasClarificationRule(
  evolution: EvolutionContext
): boolean {
  return evolution.approvedRules.some((rule) =>
    rule.toLowerCase().includes(
      "request clarification before repeating it"
    )
  );
}

// Handle unsupported or unknown commands
function handleUnknownIntent(
  evolution: EvolutionContext
): string {
  if (hasClarificationRule(evolution)) {
    return "I am not completely sure what you mean. Could you explain your request in a little more detail?";
  }

  return "I am still learning this command. Please try asking me something else.";
}

// Basic calculator
function calculate(message: string): string {
  const match = message.match(
    /(-?\d+(?:\.\d+)?)\s*([+*/-])\s*(-?\d+(?:\.\d+)?)/
  );

  if (!match) {
    return "Please provide a calculation like 25 + 10.";
  }

  const a = Number(match[1]);
  const operator = match[2];
  const b = Number(match[3]);

  let result: number;

  switch (operator) {
    case "+":
      result = a + b;
      break;

    case "-":
      result = a - b;
      break;

    case "*":
      result = a * b;
      break;

    case "/":
      if (b === 0) {
        return "Division by zero is not allowed.";
      }

      result = a / b;
      break;

    default:
      return "Unsupported operation.";
  }

  return `The answer is ${result}.`;
}
