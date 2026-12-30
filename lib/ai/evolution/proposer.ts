
import type { Analysis } from "./analyzer";

export interface EvolutionProposal {
  id: string;
  problem: string;
  proposedRule: string;
  confidence: number;
  status: "pending" | "approved" | "rejected";
  createdAt: Date;
}

export function createProposal(
  analysis: Analysis
): EvolutionProposal {
  return {
    id: crypto.randomUUID(),
    problem: analysis.problem,
    proposedRule: analysis.suggestedImprovement,
    confidence: analysis.confidence,
    status: "pending",
    createdAt: new Date(),
  };
}
