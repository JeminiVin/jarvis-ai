
import { NextRequest, NextResponse } from "next/server";

import connectDB from "@/lib/db/connect";
import User from "@/models/User";
import { verifySessionToken } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  const token = request.cookies.get("jarvis_session")?.value;

  try {
    if (!token) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 401 }
      );
    }

    const session = await verifySessionToken(token);

    if (!session) {
      return NextResponse.json(
        { authenticated: false, user: null },
        { status: 401 }
      );
    }

    await connectDB();

    const user = await User.findById(session.userId)
      .select("name email avatar emailVerified isActive")
      .lean();

    if (!user || !user.isActive) {
      const response = NextResponse.json(
        { authenticated: false, user: null },
        { status: 401 }
      );

      response.cookies.set("jarvis_session", "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });

      return response;
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        emailVerified: user.emailVerified,
      },
    });
  } catch (error) {
    console.error("Current user API error:", error);

    return NextResponse.json(
      { error: "Unable to verify session." },
      { status: 500 }
    );
  }
}
