
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { randomUUID } from "crypto";

import connectDB from "@/lib/db/connect";
import Conversation from "@/models/Conversation";
import { getCurrentUser } from "@/lib/auth/current-user";

export async function POST() {
  try {
    const currentUser = await getCurrentUser();

    if (!currentUser || !mongoose.Types.ObjectId.isValid(currentUser.id)) {
      return NextResponse.json(
        { success: false, error: "Please login first." },
        { status: 401 }
      );
    }

    await connectDB();

    const userId = new mongoose.Types.ObjectId(currentUser.id);

    // Reuse this account's most recently active conversation.
    const existing = await Conversation.findOne({ userId })
      .sort({ updatedAt: -1 })
      .select("sessionId")
      .lean();

    if (existing) {
      return NextResponse.json({
        success: true,
        sessionId: existing.sessionId,
      });
    }

    // Generate a new session ID on the server.
    const sessionId = randomUUID();

    await Conversation.create({
      userId,
      sessionId,
      userName: currentUser.name || "",
      messages: [],
    });

    return NextResponse.json({
      success: true,
      sessionId,
    });
  } catch (error) {
    console.error("Chat session creation error:", error);

    return NextResponse.json(
      { success: false, error: "Unable to initialize chat session." },
      { status: 500 }
    );
  }
}
