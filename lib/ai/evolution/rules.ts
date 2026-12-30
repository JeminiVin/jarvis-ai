
import type { EvolutionProposal } from "./proposer";

export interface ActiveRule {
  id: string;
  rule: string;
  sourceProposalId: string;
  activatedAt: Date;
}

const pendingProposals = new Map<string, EvolutionProposal>();
const activeRules = new Map<string, ActiveRule>();

export function submitProposal(
  proposal: EvolutionProposal
): EvolutionProposal {
  pendingProposals.set(proposal.id, proposal);
  return proposal;
}

export function approveProposal(
  proposalId: string
): ActiveRule | null {
  const proposal = pendingProposals.get(proposalId);

  if (!proposal || proposal.status !== "pending") {
    return null;
  }

  const updatedProposal: EvolutionProposal = {
    ...proposal,
    status: "approved",
  };

  pendingProposals.set(proposalId, updatedProposal);

  const rule: ActiveRule = {
    id: crypto.randomUUID(),
    rule: proposal.proposedRule,
    sourceProposalId: proposal.id,
    activatedAt: new Date(),
  };

  activeRules.set(rule.id, rule);

  return rule;
}

export function rejectProposal(
  proposalId: string
): boolean {
  const proposal = pendingProposals.get(proposalId);

  if (!proposal || proposal.status !== "pending") {
    return false;
  }

  pendingProposals.set(proposalId, {
    ...proposal,
    status: "rejected",
  });

  return true;
}

export function getPendingProposals(): EvolutionProposal[] {
  return Array.from(pendingProposals.values()).filter(
    (proposal) => proposal.status === "pending"
  );
}

export function getActiveRules(): ActiveRule[] {
  return Array.from(activeRules.values());
}
