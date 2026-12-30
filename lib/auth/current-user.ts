
import { cookies } from "next/headers";

import connectDB from "@/lib/db/connect";
import User from "@/models/User";
import { verifySessionToken } from "@/lib/auth/session";

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get("jarvis_session")?.value;

  try {
    if (!token) {
      return null;
    }

    const session = await verifySessionToken(token);

    if (!session) {
      return null;
    }

    await connectDB();

    const user = await User.findOne({
      _id: session.userId,
      isActive: true,
    })
      .select("name email avatar emailVerified isActive")
      .lean();

    if (!user) {
      return null;
    }

    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      avatar: user.avatar,
      emailVerified: user.emailVerified,
    };
  } catch (error) {
    console.error("Current user verification error:", error);
    return null;
  }
}
