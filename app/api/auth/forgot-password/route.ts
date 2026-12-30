
import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";

import connectDB from "@/lib/db/connect";
import User from "@/models/User";
import { sendPasswordResetEmail } from "@/lib/email/resend";


export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    if (
      !email ||
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { success: false, message: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    await connectDB();

    const user = await User.findOne({
      email,
      isActive: true,
    });

    // Same response whether account exists or not.
    const responseMessage =
      "If an account exists with this email, a password reset link will be sent.";

    if (!user) {
      return NextResponse.json({
        success: true,
        message: responseMessage,
      });
    }

    // Generate a cryptographically secure random token.
    const resetToken = randomBytes(32).toString("hex");

    // Store only the SHA-256 hash in MongoDB.
    const tokenHash = createHash("sha256")
      .update(resetToken)
      .digest("hex");

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpires = expiresAt;

    await user.save();

    const appUrl = process.env.APP_URL;

    if (!appUrl) {
      throw new Error("APP_URL is missing.");
    }

    const resetUrl = new URL("/reset-password", appUrl);
    resetUrl.searchParams.set("token", resetToken);

    try {
      await sendPasswordResetEmail({
        email: user.email,
        name: user.name,
        resetUrl: resetUrl.toString(),
      });
    } catch (emailError) {
      user.resetPasswordTokenHash = null;
      user.resetPasswordExpires = null;
      await user.save();

      throw emailError;
    }

    return NextResponse.json({
      success: true,
      message: responseMessage,
    });
  } catch (error) {
    console.error("Forgot password error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to process your request right now.",
      },
      { status: 500 }
    );
  }
}
