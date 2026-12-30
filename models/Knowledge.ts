
import mongoose, { Schema, models, model, Types } from "mongoose";

const KnowledgeSchema = new Schema(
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

    category: {
      type: String,
      default: "general",
    },

    fact: {
      type: String,
      required: true,
      trim: true,
    },

    keywords: {
      type: [String],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Preserve uniqueness for existing session-based records.
KnowledgeSchema.index(
  { sessionId: 1, fact: 1 },
  { unique: true }
);

const Knowledge =
  models.Knowledge || model("Knowledge", KnowledgeSchema);

export default Knowledge;
