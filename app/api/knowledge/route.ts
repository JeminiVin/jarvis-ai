
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/db/connect";
import Knowledge from "@/models/Knowledge";
import Conversation from "@/models/Conversation";
import { getCurrentUser } from "@/lib/auth/current-user";

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

function isValidSession(sessionId: unknown): sessionId is string {
  return (
    typeof sessionId === "string" &&
    sessionId.length >= 20 &&
    sessionId.length <= 100
  );
}

function validateKeywords(keywords: unknown): boolean {
  return (
    Array.isArray(keywords) &&
    keywords.length <= 20 &&
    keywords.every(
      (item: unknown) =>
        typeof item === "string" && item.length <= 50
    )
  );
}

function cleanKeywords(keywords: string[]): string[] {
  return [
    ...new Set(
      keywords
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean)
    ),
  ];
}

async function getAuthenticatedUser() {
  const currentUser = await getCurrentUser();

  if (!currentUser || !mongoose.Types.ObjectId.isValid(currentUser.id)) {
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
      message: "Session not found. Please initialize a valid session.",
      code: "SESSION_NOT_FOUND",
    },
    { status: 404 }
  );
}

// Verify session ownership before accessing memories.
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
// GET: FETCH AND SEARCH MEMORIES
// ---------------------------------------------

export async function GET(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const params = request.nextUrl.searchParams;

    const sessionId = params.get("sessionId");
    const search = params.get("search")?.trim() || "";
    const category = params.get("category") || "";

    if (!isValidSession(sessionId)) {
      return NextResponse.json(
        { success: false, message: "Invalid session." },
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

    const filter: Record<string, unknown> = {
      userId: auth.userId,
      sessionId,
    };

    if (category && category !== "all") {
      filter.category = category;
    }

    if (search) {
      const escapedSearch = search.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      filter.$or = [
        { fact: { $regex: escapedSearch, $options: "i" } },
        { keywords: { $regex: escapedSearch, $options: "i" } },
      ];
    }

    const memories = await Knowledge.find(filter)
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    const categories = await Knowledge.distinct("category", {
      userId: auth.userId,
      sessionId,
    });

    return NextResponse.json({
      success: true,
      memories,
      categories,
      count: memories.length,
    });
  } catch (error) {
    console.error("Knowledge GET Error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to load memories." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------
// POST: ADD OR SAVE A MEMORY
// ---------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const { sessionId, fact, category, keywords } =
      await request.json();

    if (
      !isValidSession(sessionId) ||
      typeof fact !== "string" ||
      !fact.trim() ||
      fact.trim().length > 1000
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid memory details." },
        { status: 400 }
      );
    }

    if (
      category !== undefined &&
      (typeof category !== "string" || category.trim().length > 50)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid category." },
        { status: 400 }
      );
    }

    if (keywords !== undefined && !validateKeywords(keywords)) {
      return NextResponse.json(
        { success: false, message: "Invalid keywords." },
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

    const cleanFact = fact.trim();

    const cleanCategory =
      typeof category === "string" && category.trim()
        ? category.trim()
        : "general";

    const cleanKeywordList = Array.isArray(keywords)
      ? cleanKeywords(keywords)
      : [];

    const memory = await Knowledge.findOneAndUpdate(
      {
        userId: auth.userId,
        sessionId,
        fact: cleanFact,
      },
      {
        $set: {
          userId: auth.userId,
          category: cleanCategory,
          keywords: cleanKeywordList,
        },
        $setOnInsert: {
          sessionId,
          fact: cleanFact,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      }
    );

    return NextResponse.json({
      success: true,
      message: "Memory saved successfully.",
      memory,
    });
  } catch (error) {
    console.error("Knowledge POST Error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to save memory." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------
// PATCH: EDIT AN EXISTING MEMORY
// ---------------------------------------------

export async function PATCH(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const { sessionId, memoryId, fact, category, keywords } =
      await request.json();

    if (
      !isValidSession(sessionId) ||
      typeof memoryId !== "string" ||
      !mongoose.isValidObjectId(memoryId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request." },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};

    if (fact !== undefined) {
      if (
        typeof fact !== "string" ||
        !fact.trim() ||
        fact.trim().length > 1000
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid memory text." },
          { status: 400 }
        );
      }

      updates.fact = fact.trim();
    }

    if (category !== undefined) {
      if (
        typeof category !== "string" ||
        category.trim().length > 50
      ) {
        return NextResponse.json(
          { success: false, message: "Invalid category." },
          { status: 400 }
        );
      }

      updates.category = category.trim() || "general";
    }

    if (keywords !== undefined) {
      if (!validateKeywords(keywords)) {
        return NextResponse.json(
          { success: false, message: "Invalid keywords." },
          { status: 400 }
        );
      }

      updates.keywords = cleanKeywords(keywords);
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { success: false, message: "No changes provided." },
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

    const memory = await Knowledge.findOneAndUpdate(
      {
        _id: memoryId,
        userId: auth.userId,
        sessionId,
      },
      {
        $set: updates,
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!memory) {
      return NextResponse.json(
        { success: false, message: "Memory not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Memory updated successfully.",
      memory,
    });
  } catch (error) {
    console.error("Knowledge PATCH Error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to update memory." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------
// DELETE: REMOVE A MEMORY
// ---------------------------------------------

export async function DELETE(request: NextRequest) {
  try {
    const auth = await getAuthenticatedUser();

    if (!auth) {
      return unauthorizedResponse();
    }

    const { sessionId, memoryId } = await request.json();

    if (
      !isValidSession(sessionId) ||
      typeof memoryId !== "string" ||
      !mongoose.isValidObjectId(memoryId)
    ) {
      return NextResponse.json(
        { success: false, message: "Invalid request." },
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

    const deletedMemory = await Knowledge.findOneAndDelete({
      _id: memoryId,
      userId: auth.userId,
      sessionId,
    });

    if (!deletedMemory) {
      return NextResponse.json(
        { success: false, message: "Memory not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: "Memory deleted successfully.",
    });
  } catch (error) {
    console.error("Knowledge DELETE Error:", error);

    return NextResponse.json(
      { success: false, message: "Unable to delete memory." },
      { status: 500 }
    );
  }
}
