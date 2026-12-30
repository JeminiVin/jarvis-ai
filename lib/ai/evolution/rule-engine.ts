
import mongoose from "mongoose";
import connectDB from "@/lib/db/connect";
import Evolution from "@/models/Evolution";

export interface EvolutionContext {
  approvedRules: string[];
  totalRules: number;
}

export async function loadEvolutionContext(
  userId: string
): Promise<EvolutionContext> {
  await connectDB();

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    return {
      approvedRules: [],
      totalRules: 0,
    };
  }

  const rules = await Evolution.find({
    userId: new mongoose.Types.ObjectId(userId),
    status: "approved",
  })
    .sort({ activatedAt: -1 })
    .limit(20)
    .select("proposedRule")
    .lean();

  const approvedRules = rules
    .map((item) => item.proposedRule)
    .filter(
      (rule): rule is string =>
        typeof rule === "string" && rule.trim().length > 0
    );

  return {
    approvedRules,
    totalRules: approvedRules.length,
  };
}
