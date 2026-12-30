
import type { Observation } from "./observer";

export interface Analysis {
  problem: string;
  suggestedImprovement: string;
  confidence: number;
}

export function analyzeObservation(
  observation: Observation
): Analysis | null {
  if (observation.feedback === "positive") {
    return null;
  }

  if (observation.feedback === "correction" && observation.correction) {
    return {
      problem: "User corrected the response.",
      suggestedImprovement: observation.correction,
      confidence: 0.9,
    };
  }

  if (observation.feedback === "negative") {
    return {
      problem: "User marked the response as incorrect.",
      suggestedImprovement:
        "Review the response and request clarification before repeating it.",
      confidence: 0.6,
    };
  }

  return null;
}
