
import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/db/connect";
import Conversation from "@/models/Conversation";
import Knowledge from "@/models/Knowledge";

import { getCurrentUser } from "@/lib/auth/current-user";
import { processMessage } from "@/lib/ai/engine";
import { loadEvolutionContext } from "@/lib/ai/evolution/rule-engine";

// ---------------------------------------------
// HELPERS
// ---------------------------------------------

function extractKeywords(value: string): string[] {
  return [
    ...new Set(
      value
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, "")
        .split(/\s+/)
        .filter((word) => word.length > 2)
    ),
  ].slice(0, 20);
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
}

function cleanFact(value: string): string {
  return value.trim().replace(/[.!?]+$/, "").slice(0, 1000);
}

// ---------------------------------------------
// SESSION VALIDATION
// ---------------------------------------------

function isValidSessionId(sessionId: unknown): sessionId is string {
  return (
    typeof sessionId === "string" &&
    sessionId.length >= 20 &&
    sessionId.length <= 100
  );
}

// ---------------------------------------------
// MEMORY SAVE FUNCTION
// ---------------------------------------------

async function saveMemory(
  userId: mongoose.Types.ObjectId,
  sessionId: string,
  fact: string,
  category: string
) {
  const clean = cleanFact(fact);

  if (!clean || clean.length < 3) {
    return null;
  }

  const keywords = extractKeywords(clean);

  return Knowledge.findOneAndUpdate(
    {
      userId,
      sessionId,
      fact: clean,
    },
    {
      $set: {
        userId,
        category,
        keywords,
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    }
  );
}

// ---------------------------------------------
// SMART MEMORY EXTRACTOR
// ---------------------------------------------

type ExtractedMemory = {
  fact: string;
  category: string;
};

function extractMemories(message: string): ExtractedMemory[] {
  const memories: ExtractedMemory[] = [];
  const text = message.trim();

  if (!text || text.length > 4000) {
    return memories;
  }

  // 1. Detect name
  const nameMatch = text.match(
    /(?:my name is|call me|you can call me)\s+([a-zA-Z][a-zA-Z'-]*(?:\s+[a-zA-Z][a-zA-Z'-]*){0,2})/i
  );

  if (nameMatch) {
    const name = nameMatch[1].trim();

    if (name.length >= 2 && name.length <= 40) {
      memories.push({
        fact: `My name is ${name}.`,
        category: "personal",
      });
    }
  }

  // 2. Detect profession
  const professionMatch = text.match(
    /(?:i am|i'm|i work as|my profession is)\s+(?:an?\s+)?(.{2,100})/i
  );

  if (professionMatch && !nameMatch) {
    const profession = cleanFact(professionMatch[1]);

    const professionKeywords =
      /\b(developer|engineer|designer|student|teacher|freelancer|programmer|architect|manager|consultant|founder|analyst|tester|administrator)\b/i;

    if (professionKeywords.test(profession)) {
      memories.push({
        fact: `My profession is ${profession}.`,
        category: "profession",
      });
    }
  }

  // 3. Detect technology and skills
  const skillsMatch = text.match(
    /(?:i work with|i use|i know|i have experience with|my tech stack includes|my skills include)\s+(.{3,250})/i
  );

  if (skillsMatch) {
    const skills = cleanFact(skillsMatch[1]);

    if (skills.length >= 3) {
      memories.push({
        fact: `My technologies and skills include ${skills}.`,
        category: "skills",
      });
    }
  }

  // 4. Detect preferences
  const preferenceMatch = text.match(
    /(?:i prefer|my preferred (?:tool|technology|framework|language|approach) is|i usually use)\s+(.{2,200})/i
  );

  if (preferenceMatch) {
    const preference = cleanFact(preferenceMatch[1]);

    if (preference.length >= 2) {
      memories.push({
        fact: `My preference: ${preference}.`,
        category: "preferences",
      });
    }
  }

  // 5. Detect current projects
  const projectMatch = text.match(
    /(?:i am building|i'm building|i am working on|i'm working on|my current project is)\s+(.{3,200})/i
  );

  if (projectMatch) {
    const project = cleanFact(projectMatch[1]);

    if (project.length >= 3) {
      memories.push({
        fact: `My current project is ${project}.`,
        category: "projects",
      });
    }
  }

  // Avoid duplicate extracted facts
  return [
    ...new Map(
      memories.map((memory) => [
        normalize(memory.fact),
        memory,
      ])
    ).values(),
  ];
}

// ---------------------------------------------
// POST: AUTHENTICATED CHAT + SMART MEMORY
// ---------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    // 1. Authenticate user
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        { error: "Unauthorized. Please login first." },
        { status: 401 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(currentUser.id)) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    const userId = new mongoose.Types.ObjectId(currentUser.id);

    // 2. Validate request
    const { message, sessionId } = body;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 4000 ||
      !isValidSessionId(sessionId)
    ) {
      return NextResponse.json(
        { error: "Invalid message or session." },
        { status: 400 }
      );
    }

    await connectDB();

    // 3. Accept only an existing server-created session
    const conversation = await Conversation.findOne({
      sessionId,
      userId,
    });

    if (!conversation) {
      return NextResponse.json(
        {
          error: "Session not found. Please initialize a new session.",
          code: "SESSION_NOT_FOUND",
        },
        { status: 404 }
      );
    }

    const cleanMessage = message.trim();
    let reply = "";

    // -----------------------------------------
    // 5. DETECT USER NAME
    // -----------------------------------------

    const nameMatch = cleanMessage.match(
      /(?:my name is|call me|you can call me)\s+([a-zA-Z][a-zA-Z'-]*(?:\s+[a-zA-Z][a-zA-Z'-]*){0,2})/i
    );

    if (nameMatch) {
      const detectedName = nameMatch[1].trim();

      conversation.userName = detectedName;

      await Knowledge.deleteMany({
        userId,
        sessionId,
        category: "personal",
        fact: /^My name is /i,
      });

      await saveMemory(
        userId,
        sessionId,
        `My name is ${detectedName}.`,
        "personal"
      );
    }

    // -----------------------------------------
    // 6. EXPLICIT REMEMBER COMMAND
    // -----------------------------------------

    const rememberMatch = cleanMessage.match(
      /^(?:jarvis[\s,:-]*)?(?:please\s+)?(?:remember that|remember|save this|note that|store this)\s+(.+)$/i
    );

    if (rememberMatch) {
      const fact = cleanFact(rememberMatch[1]);

      if (fact.length > 0) {
        await saveMemory(userId, sessionId, fact, "general");

        reply = `Understood! I have remembered that ${fact}.`;
      } else {
        reply = "What would you like me to remember?";
      }
    }

    // -----------------------------------------
    // 7. FORGET A MEMORY
    // -----------------------------------------

    else if (
      /^(?:jarvis[\s,:-]*)?(?:please\s+)?forget\b/i.test(cleanMessage)
    ) {
      const forgetMatch = cleanMessage.match(
        /^(?:jarvis[\s,:-]*)?(?:please\s+)?forget(?:\s+that)?\s+(.+)$/i
      );

      if (!forgetMatch) {
        reply =
          "Please specify exactly what information you want me to forget.";
      } else {
        const target = cleanFact(forgetMatch[1]);
        const targetWords = extractKeywords(target);

        if (!targetWords.length) {
          reply =
            "Please mention the specific memory you want me to forget.";
        } else {
          const memories = await Knowledge.find({
            userId,
            sessionId,
          }).lean();

          const matches = memories
            .map((item) => {
              const searchableText = normalize(
                `${item.fact} ${(item.keywords || []).join(" ")}`
              );

              const score = targetWords.filter((word) =>
                searchableText.includes(word)
              ).length;

              return { item, score };
            })
            .filter((result) => result.score > 0)
            .sort((a, b) => b.score - a.score);

          if (!matches.length) {
            reply = "I couldn't find a matching memory to forget.";
          } else if (
            matches.length > 1 &&
            matches[0].score === matches[1].score
          ) {
            reply =
              "I found multiple matching memories. Please specify more details so I remove the correct one.";
          } else {
            const selectedMemory = matches[0].item;

            await Knowledge.deleteOne({
              _id: selectedMemory._id,
              userId,
              sessionId,
            });

            reply = `I have forgotten this information: ${selectedMemory.fact}`;
          }
        }
      }
    }

    // -----------------------------------------
    // 8. RECALL ALL MEMORIES
    // -----------------------------------------

    else if (
      /what do you know about me|what do you remember about me|what have you remembered|show my memories|my saved information|what do you remember/i.test(
        cleanMessage
      )
    ) {
      const memories = await Knowledge.find({
        userId,
        sessionId,
      })
        .sort({ updatedAt: -1 })
        .limit(20)
        .lean();

      if (memories.length > 0) {
        reply =
          "Here is what I remember about you:\n" +
          memories
            .map((item, index) => `${index + 1}. ${item.fact}`)
            .join("\n");
      } else {
        reply =
          "I haven't saved any information yet. You can tell me to remember something.";
      }
    }

    // -----------------------------------------
    // 9. SEARCH RELEVANT MEMORIES
    // -----------------------------------------

    else if (
      /what is my|what are my|do you know my|tell me my|which .* do i|what do i prefer|what do i use/i.test(
        cleanMessage
      )
    ) {
      const keywords = extractKeywords(cleanMessage);

      const memories = keywords.length
        ? await Knowledge.find({
            userId,
            sessionId,
            keywords: { $in: keywords },
          })
            .sort({ updatedAt: -1 })
            .limit(10)
            .lean()
        : [];

      if (memories.length > 0) {
        reply =
          "Based on what you told me earlier:\n" +
          memories.map((item) => `• ${item.fact}`).join("\n");
      } else {
        reply =
          "I couldn't find that information in my saved memories yet.";
      }
    }

    // -----------------------------------------
    // 10. AUTOMATIC MEMORY EXTRACTION
    // -----------------------------------------

    else {
      const extractedMemories = extractMemories(cleanMessage);

      for (const memory of extractedMemories) {
        await saveMemory(
          userId,
          sessionId,
          memory.fact,
          memory.category
        );
      }

      // ---------------------------------------
      // 11. NORMAL AI RESPONSE + EVOLUTION
      // ---------------------------------------

      const evolutionContext = await loadEvolutionContext(
        currentUser.id
      );

      reply = processMessage(
        cleanMessage,
        {
          userName: conversation.userName,
        },
        [],
        evolutionContext
      );
    }

    // -----------------------------------------
    // 12. SAVE CONVERSATION
    // -----------------------------------------

    conversation.messages.push(
      {
        role: "user",
        content: cleanMessage,
        createdAt: new Date(),
      },
      {
        role: "assistant",
        content: reply,
        createdAt: new Date(),
      }
    );

    // Keep latest 100 messages
    if (conversation.messages.length > 100) {
      conversation.messages.splice(
        0,
        conversation.messages.length - 100
      );
    }

    await conversation.save();

    return NextResponse.json({
      success: true,
      reply,
      userName: conversation.userName,
      sessionId: conversation.sessionId,
      totalMessages: conversation.messages.length,
    });
  } catch (error) {
    console.error("JARVIS Smart Memory Error:", error);

    return NextResponse.json(
      { error: "JARVIS memory system failed." },
      { status: 500 }
    );
  }
}

// ---------------------------------------------
// GET: RETRIEVE AUTHENTICATED USER CONVERSATION
// ---------------------------------------------

export async function GET(request: NextRequest) {
  try {
    // 1. Authenticate user
    const currentUser = await getCurrentUser();

    if (!currentUser) {
      return NextResponse.json(
        { error: "Unauthorized. Please login first." },
        { status: 401 }
      );
    }

    if (!mongoose.Types.ObjectId.isValid(currentUser.id)) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    const userId = new mongoose.Types.ObjectId(currentUser.id);

    // 2. Validate session
    const sessionId = request.nextUrl.searchParams.get("sessionId");

    if (!isValidSessionId(sessionId)) {
      return NextResponse.json(
        { error: "Invalid session." },
        { status: 400 }
      );
    }

    await connectDB();

    // 3. Retrieve only the authenticated user's conversation
    const conversation = await Conversation.findOne(
      {
        sessionId,
        userId,
      },
      {
        messages: 1,
        userName: 1,
        sessionId: 1,
      }
    ).lean();

    return NextResponse.json({
      success: true,
      userName: conversation?.userName || currentUser.name || "",
      sessionId: conversation?.sessionId || sessionId,
      messages: conversation?.messages || [],
    });
  } catch (error) {
    console.error("Conversation retrieval error:", error);

    return NextResponse.json(
      { error: "Unable to retrieve conversations." },
      { status: 500 }
    );
  }
}
