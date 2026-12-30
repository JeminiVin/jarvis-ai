
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/db/connect";
import Conversation from "@/models/Conversation";
import Evolution from "@/models/Evolution";
import { getCurrentUser } from "@/lib/auth/current-user";

import { createObservation } from "@/lib/ai/evolution/observer";
import { analyzeObservation } from "@/lib/ai/evolution/analyzer";
import { createProposal } from "@/lib/ai/evolution/proposer";

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const validSessionId = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length >= 20 &&
  value.length <= 100;

async function getAuthenticatedUser() {
  const currentUser = await getCurrentUser();

  if (
    !currentUser ||
    !mongoose.Types.ObjectId.isValid(currentUser.id)
  ) {
    return null;
  }

  return {
    id: currentUser.id,
    userId: new mongoose.Types.ObjectId(currentUser.id),
  };
}

function unauthorizedResponse() {
  return NextResponse.json(
    {
      success: false,
      message: "Unauthorized. Please login first.",
    },
    { status: 401 }
  );
}

function invalidSessionResponse() {
  return NextResponse.json(
    {
      success: false,
      message: "Session not found or access denied.",
      code: "SESSION_NOT_FOUND",
    },
    { status: 404 }
  );
}

async function verifySessionOwnership(
  sessionId: string,
  userId: mongoose.Types.ObjectId
) {
  const conversation = await Conversation.exists({
    sessionId,
    userId,
  });

  return Boolean(conversation);
}

// ---------------------------------------------
// GET: FETCH USER EVOLUTION PROPOSALS
// ---------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const sessionId = request.nextUrl.searchParams.get("sessionId");

    if (!validSessionId(sessionId)) {
      return NextResponse.json(
        { success: false, message: "Invalid session ID." },
        { status: 400 }
      );
    }

    await connectDB();

    const ownsSession = await verifySessionOwnership(
      sessionId,
      auth.userId
    );

    if (!ownsSession) {
      return invalidSessionResponse();
    }

    const proposals = await Evolution.find({
      userId: auth.userId,
      sessionId,
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({
      success: true,
      proposals,
    });
  } catch (error) {
    console.error("Evolution GET error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to fetch proposals." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------
// POST: CREATE EVOLUTION PROPOSAL
// ---------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const body = await request.json();

    const {
      sessionId,
      userMessage,
      jarvisResponse,
      feedback,
      correction,
    } = body;

    if (
      !validSessionId(sessionId) ||
      typeof userMessage !== "string" ||
      typeof jarvisResponse !== "string" ||
      !userMessage.trim() ||
      !jarvisResponse.trim() ||
      !["positive", "negative", "correction"].includes(feedback)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid observation data." },
        { status: 400 }
      );
    }

    if (
      userMessage.length > 4000 ||
      jarvisResponse.length > 4000 ||
      (correction !== undefined &&
        (typeof correction !== "string" || correction.length > 2000))
    ) {
      return NextResponse.json(
        { success: false, message: "Input exceeds allowed length." },
        { status: 400 }
      );
    }

    if (feedback === "correction" && !correction?.trim()) {
      return NextResponse.json(
        { success: false, message: "Please provide a correction." },
        { status: 400 }
      );
    }

    await connectDB();

    const ownsSession = await verifySessionOwnership(
      sessionId,
      auth.userId
    );

    if (!ownsSession) {
      return invalidSessionResponse();
    }

    const observation = createObservation({
      sessionId,
      userMessage: userMessage.trim(),
      jarvisResponse: jarvisResponse.trim(),
      feedback,
      ...(typeof correction === "string"
        ? { correction: correction.trim() }
        : {}),
    });

    const analysis = analyzeObservation(observation);

    if (!analysis) {
      return NextResponse.json({
        success: true,
        proposalCreated: false,
        message: "No improvement proposal required.",
      });
    }

    const proposal = createProposal(analysis);

    const savedProposal = await Evolution.create({
      userId: auth.userId,
      sessionId,
      problem: proposal.problem,
      proposedRule: proposal.proposedRule,
      confidence: proposal.confidence,
      status: "pending",
    });

    return NextResponse.json({
      success: true,
      proposalCreated: true,
      proposal: savedProposal,
    });
  } catch (error) {
    console.error("Evolution POST error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to process observation." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------
// PATCH: APPROVE OR REJECT PROPOSAL
// ---------------------------------------------

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const body = await request.json();

    const { sessionId, proposalId, action } = body;

    if (
      !validSessionId(sessionId) ||
      typeof proposalId !== "string" ||
      !mongoose.isValidObjectId(proposalId) ||
      !["approve", "reject"].includes(action)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid approval request." },
        { status: 400 }
      );
    }

    await connectDB();

    const ownsSession = await verifySessionOwnership(
      sessionId,
      auth.userId
    );

    if (!ownsSession) {
      return invalidSessionResponse();
    }

    const updatedProposal = await Evolution.findOneAndUpdate(
      {
        _id: proposalId,
        userId: auth.userId,
        sessionId,
        status: "pending",
      },
      {
        $set: {
          status: action === "approve" ? "approved" : "rejected",
          activatedAt: action === "approve" ? new Date() : null,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedProposal) {
      return NextResponse.json(
        {
          success: false,
          message: "Proposal not found or already reviewed.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      proposal: updatedProposal,
    });
  } catch (error) {
    console.error("Evolution PATCH error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to update proposal." },
      { status: 500 }
    );
  }
}
