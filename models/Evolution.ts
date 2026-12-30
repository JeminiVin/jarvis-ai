
import mongoose, { Schema, models, model } from "mongoose";

const EvolutionSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: undefined,
      index: true,
    },

    sessionId: {
      type: String,
      required: true,
      index: true,
    },

    problem: {
      type: String,
      required: true,
      trim: true,
    },

    proposedRule: {
      type: String,
      required: true,
      trim: true,
    },

    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    activatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

EvolutionSchema.index({ sessionId: 1, status: 1 });
EvolutionSchema.index({ userId: 1, status: 1 });

const Evolution =
  models.Evolution || model("Evolution", EvolutionSchema);

export default Evolution;
