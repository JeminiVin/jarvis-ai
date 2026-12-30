
"use client";

import { useRef, useState, useEffect, type FormEvent } from "react";

import {
  Activity,
  BrainCircuit,
  LayoutDashboard,
  Mic,
  MicOff,
  Settings,
  Sparkles,
  History,
  Send,
  MessageCircle,
  Cpu,
  CalendarDays,
  Clock3,
  CircleDot,
  ThumbsUp,
  ThumbsDown,
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  Save,
  Database,
  RefreshCw,
  Lightbulb,
  Check,
  Ban,
} from "lucide-react";

import JarvisOrb, {
  type JarvisStatus,
} from "@/components/jarvis/JarvisOrb";

type SpeechResult = {
  0: { transcript: string };
  isFinal: boolean;
};

type SpeechEvent = {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
};

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

type FeedbackValue = "positive" | "negative";

type KnowledgeMemory = {
  _id: string;
  fact: string;
  category: string;
  keywords: string[];
  createdAt?: string;
  updatedAt?: string;
};

type EvolutionProposal = {
  _id: string;
  problem: string;
  proposedRule: string;
  confidence: number;
  status: "pending" | "approved" | "rejected";
  createdAt?: string;
  activatedAt?: string | null;
};

export default function Home() {
  const [status, setStatus] = useState<JarvisStatus>("idle");
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState("");

  const [sessionId, setSessionId] = useState("");
  const [history, setHistory] = useState<ChatMessage[]>([]);
  const [feedbackByMessage, setFeedbackByMessage] = useState<Record<number, FeedbackValue>>({});
  const [feedbackLoading, setFeedbackLoading] = useState<number | null>(null);
  const [clock, setClock] = useState<Date | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  // Memory Center state
  const [memories, setMemories] = useState<KnowledgeMemory[]>([]);
  const [memoryCategories, setMemoryCategories] = useState<string[]>([]);
  const [memorySearch, setMemorySearch] = useState("");
  const [memoryCategory, setMemoryCategory] = useState("all");
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryError, setMemoryError] = useState("");
  const [memoryModalOpen, setMemoryModalOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<KnowledgeMemory | null>(null);
  const [memoryFact, setMemoryFact] = useState("");
  const [memoryCategoryInput, setMemoryCategoryInput] = useState("general");
  const [memoryKeywordsInput, setMemoryKeywordsInput] = useState("");
  const [memorySaving, setMemorySaving] = useState(false);

  // Evolution Center state
  const [evolutionItems, setEvolutionItems] = useState<EvolutionProposal[]>([]);
  const [evolutionLoading, setEvolutionLoading] = useState(false);
  const [evolutionError, setEvolutionError] = useState("");
  const [evolutionActionId, setEvolutionActionId] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const processingRef = useRef(false);

  // Initialize persistent session
  
// Initialize authenticated server-generated session
useEffect(() => {
  let cancelled = false;

  const initializeSession = async () => {
    try {
      const response = await fetch("/api/chat/session", {
        method: "POST",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok || !data.success || !data.sessionId) {
        throw new Error(data.error || "Unable to initialize JARVIS session.");
      }

      if (!cancelled) {
        localStorage.setItem("jarvis_session_id", data.sessionId);
        setSessionId(data.sessionId);
      }
    } catch (error) {
      if (!cancelled) {
        setError(
          error instanceof Error
            ? error.message
            : "Unable to initialize JARVIS session."
        );
      }
    }
  };

  void initializeSession();

  return () => {
    cancelled = true;
  };
}, []);


  // Load previous conversation history
  useEffect(() => {
    if (!sessionId) return;

    let cancelled = false;

    const loadHistory = async () => {
      try {
        const response = await fetch(
          `/api/chat?sessionId=${encodeURIComponent(sessionId)}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load memory.");
        }

        if (!cancelled && data.success) {
          setHistory(data.messages || []);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Memory loading error:", err);
        }
      }
    };

    loadHistory();

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  // Load saved knowledge memories from MongoDB
  useEffect(() => {
    if (!sessionId) return;

    let cancelled = false;
    const controller = new AbortController();

    const loadMemories = async () => {
      setMemoryLoading(true);
      setMemoryError("");

      try {
        const params = new URLSearchParams({ sessionId });

        if (memorySearch.trim()) params.set("search", memorySearch.trim());
        if (memoryCategory !== "all") params.set("category", memoryCategory);

        const response = await fetch(`/api/knowledge?${params.toString()}`, {
          signal: controller.signal,
        });
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load saved memories.");
        }

        if (!cancelled) {
          setMemories(Array.isArray(data.memories) ? data.memories : []);
          setMemoryCategories(Array.isArray(data.categories) ? data.categories : []);
        }
      } catch (err) {
        if (!cancelled && !(err instanceof DOMException && err.name === "AbortError")) {
          setMemoryError(err instanceof Error ? err.message : "Unable to load memories.");
        }
      } finally {
        if (!cancelled) setMemoryLoading(false);
      }
    };

    const timer = window.setTimeout(() => void loadMemories(), 250);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [sessionId, memorySearch, memoryCategory]);

  // Load Evolution Engine proposals
  useEffect(() => {
    if (!sessionId) return;

    let cancelled = false;
    const controller = new AbortController();

    const loadEvolution = async () => {
      setEvolutionLoading(true);
      setEvolutionError("");

      try {
        const response = await fetch(
          `/api/evolution?sessionId=${encodeURIComponent(sessionId)}`,
          { signal: controller.signal }
        );
        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Unable to load evolution proposals.");
        }

        if (!cancelled) {
          setEvolutionItems(Array.isArray(data.proposals) ? data.proposals : []);
        }
      } catch (err) {
        if (!cancelled && !(err instanceof DOMException && err.name === "AbortError")) {
          setEvolutionError(
            err instanceof Error ? err.message : "Unable to load evolution proposals."
          );
        }
      } finally {
        if (!cancelled) setEvolutionLoading(false);
      }
    };

    void loadEvolution();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [sessionId]);

  const updateEvolutionProposal = async (
    proposalId: string,
    action: "approve" | "reject"
  ) => {
    if (!sessionId || evolutionActionId) return;

    setEvolutionActionId(proposalId);
    setEvolutionError("");

    try {
      const response = await fetch("/api/evolution", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, proposalId, action }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || `Unable to ${action} proposal.`);
      }

      setEvolutionItems((current) =>
        current.map((item) =>
          item._id === proposalId
            ? { ...item, status: action === "approve" ? "approved" : "rejected" }
            : item
        )
      );
    } catch (err) {
      setEvolutionError(
        err instanceof Error ? err.message : "Unable to update proposal."
      );
    } finally {
      setEvolutionActionId(null);
    }
  };

  const openAddMemory = () => {
    setEditingMemory(null);
    setMemoryFact("");
    setMemoryCategoryInput("general");
    setMemoryKeywordsInput("");
    setMemoryModalOpen(true);
  };

  const openEditMemory = (memory: KnowledgeMemory) => {
    setEditingMemory(memory);
    setMemoryFact(memory.fact);
    setMemoryCategoryInput(memory.category || "general");
    setMemoryKeywordsInput((memory.keywords || []).join(", "));
    setMemoryModalOpen(true);
  };

  const saveMemory = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionId || !memoryFact.trim()) return;

    setMemorySaving(true);
    setMemoryError("");

    const keywords = memoryKeywordsInput
      .split(",")
      .map((keyword) => keyword.trim())
      .filter(Boolean);

    try {
      const isEditing = Boolean(editingMemory);
      const response = await fetch("/api/knowledge", {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          ...(isEditing ? { memoryId: editingMemory?._id } : {}),
          fact: memoryFact.trim(),
          category: memoryCategoryInput.trim() || "general",
          keywords,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save memory.");
      }

      setMemoryModalOpen(false);
      setEditingMemory(null);

      // Refresh the list so category and search results stay accurate.
      const params = new URLSearchParams({ sessionId });
      if (memorySearch.trim()) params.set("search", memorySearch.trim());
      if (memoryCategory !== "all") params.set("category", memoryCategory);

      const refreshResponse = await fetch(`/api/knowledge?${params.toString()}`);
      const refreshData = await refreshResponse.json();

      if (refreshResponse.ok && refreshData.success) {
        setMemories(refreshData.memories || []);
        setMemoryCategories(refreshData.categories || []);
      }
    } catch (err) {
      setMemoryError(err instanceof Error ? err.message : "Unable to save memory.");
    } finally {
      setMemorySaving(false);
    }
  };

  const deleteMemory = async (memory: KnowledgeMemory) => {
    if (!sessionId) return;

    const confirmed = window.confirm(`Delete this memory?\\n\\n"${memory.fact}"`);
    if (!confirmed) return;

    setMemoryError("");

    try {
      const response = await fetch("/api/knowledge", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, memoryId: memory._id }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete memory.");
      }

      setMemories((current) => current.filter((item) => item._id !== memory._id));
    } catch (err) {
      setMemoryError(err instanceof Error ? err.message : "Unable to delete memory.");
    }
  };

  // Speak JARVIS response
  const speakResponse = (text: string) => {
    if (!("speechSynthesis" in window)) {
      setStatus("idle");
      processingRef.current = false;
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    utterance.lang = "en-IN";
    utterance.rate = speechRate;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => {
      setStatus("speaking");
    };

    utterance.onend = () => {
      setStatus("idle");
      processingRef.current = false;
    };

    utterance.onerror = () => {
      setStatus("idle");
      processingRef.current = false;
    };

    window.speechSynthesis.speak(utterance);
  };

  // Send message to custom JARVIS engine
  const sendToJarvis = async (message: string) => {
    if (!message.trim() || !sessionId) return;

    processingRef.current = true;

    setStatus("thinking");
    setError("");

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: message.trim(),
          sessionId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Something went wrong.");
      }


      // Update conversation history
      setHistory((previous) => [
        ...previous,
        { role: "user", content: message.trim() },
        { role: "assistant", content: data.reply },
      ]);

      // Speak response
      speakResponse(data.reply);

    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Unable to connect to JARVIS.";

      setError(message);
      setStatus("idle");
      processingRef.current = false;
    }
  };

  // Submit response feedback to the Self-Evolution API
  const submitFeedback = async (
    assistantMessageIndex: number,
    feedback: FeedbackValue
  ) => {
    if (!sessionId || feedbackLoading !== null) return;

    const assistantMessage = history[assistantMessageIndex];
    const previousMessage = history[assistantMessageIndex - 1];

    if (
      !assistantMessage ||
      assistantMessage.role !== "assistant" ||
      !previousMessage ||
      previousMessage.role !== "user"
    ) {
      setError("Unable to match this response with its question.");
      return;
    }

    setFeedbackLoading(assistantMessageIndex);
    setError("");

    try {
      const response = await fetch("/api/evolution", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId,
          userMessage: previousMessage.content,
          jarvisResponse: assistantMessage.content,
          feedback,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || data.error || "Unable to submit feedback."
        );
      }

      setFeedbackByMessage((previous) => ({
        ...previous,
        [assistantMessageIndex]: feedback,
      }));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit feedback."
      );
    } finally {
      setFeedbackLoading(null);
    }
  };

  // Start microphone
  const startListening = () => {
    const speechWindow = window as SpeechWindow;

    const SpeechRecognition =
      speechWindow.SpeechRecognition ||
      speechWindow.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser.");
      return;
    }

    setError("");
    setTranscript("");

    const recognition = new SpeechRecognition();

    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      let finalText = "";
      let interimText = "";

      for (
        let i = event.resultIndex;
        i < event.results.length;
        i++
      ) {
        const result = event.results[i];

        if (result.isFinal) {
          finalText += result[0].transcript;
        } else {
          interimText += result[0].transcript;
        }
      }

      if (interimText) {
        setTranscript(interimText);
      }

      if (finalText.trim()) {
        setTranscript(finalText.trim());

        recognition.stop();

        void sendToJarvis(finalText.trim());
      }
    };

    recognition.onerror = (event) => {
      setError(`Microphone error: ${event.error}`);
      setStatus("idle");
      recognitionRef.current = null;
    };

    recognition.onend = () => {
      recognitionRef.current = null;

      if (!processingRef.current) {
        setStatus("idle");
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setStatus("listening");
    } catch {
      setError("Unable to start microphone. Please try again.");
      setStatus("idle");
      recognitionRef.current = null;
    }
  };

  // Microphone button
  const handleMicrophone = () => {
    if (status === "listening") {
      recognitionRef.current?.stop();
      setStatus("idle");
      return;
    }

    if (status === "thinking" || status === "speaking") {
      return;
    }

    startListening();
  };

  // Stop audio and microphone on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  // Live desktop-style clock
  useEffect(() => {
    // Set the clock only after the component mounts in the browser.
    // This keeps the server-rendered and initial client HTML identical.
    const updateClock = () => setClock(new Date());

    updateClock();

    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Dynamic status text
  const statusText: Record<JarvisStatus, string> = {
    idle: "JARVIS is ready.",
    listening: "JARVIS is listening...",
    thinking: "JARVIS is thinking...",
    speaking: "JARVIS is speaking...",
  };

  const handleTextSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const message = draft.trim();
    if (!message || status === "thinking" || status === "speaking") return;
    setDraft("");
    setTranscript(message);
    void sendToJarvis(message);
  };

  const statusLabel: Record<JarvisStatus, string> = {
    idle: "STANDBY",
    listening: "LISTENING",
    thinking: "PROCESSING",
    speaking: "SPEAKING",
  };

  const recentMessages = history.slice(-5).reverse();

  return (
    <main className="jarvis-app min-vh-100 text-white" style={{ background: "#020508", color: "#eaf7ff" }}>
      <style jsx global>{`
        /* Premium JARVIS typography system */
        .jarvis-app,
        .jarvis-app button,
        .jarvis-app input,
        .jarvis-app textarea {
          font-family: Inter, "Segoe UI", -apple-system, BlinkMacSystemFont,
            "Helvetica Neue", Arial, sans-serif;
          -webkit-font-smoothing: antialiased;
          -moz-osx-font-smoothing: grayscale;
        }

        .jarvis-app {
          font-size: 14px;
          line-height: 1.55;
          letter-spacing: 0.005em;
          font-feature-settings: "ss01" on, "cv11" on;
        }

        .jarvis-app h1,
        .jarvis-app h2,
        .jarvis-app h3,
        .jarvis-app h4,
        .jarvis-app h5,
        .jarvis-app h6 {
          font-family: Inter, "Segoe UI", sans-serif;
          font-weight: 650;
          letter-spacing: -0.025em;
          line-height: 1.25;
        }

        .jarvis-app .fw-bold,
        .jarvis-app .fw-semibold {
          letter-spacing: -0.015em;
        }

        .jarvis-app .small {
          font-size: 0.82rem;
          line-height: 1.6;
        }

        .jarvis-desktop { min-height:100vh; background:radial-gradient(ellipse at 50% 42%,rgba(0,115,180,.10),transparent 48%),#020508; }
        .jarvis-topbar { height:58px; background:#030609; border-bottom:1px solid rgba(0,190,255,.18); }
        .jarvis-top-meta { color:#8ba0b2; font-size:.72rem; font-weight:550; letter-spacing:.055em; white-space:nowrap; font-variant-numeric:tabular-nums; }
        .jarvis-panel { background:rgba(5,12,19,.94); border:1px solid rgba(0,174,226,.24); border-radius:13px; box-shadow:inset 0 0 22px rgba(0,140,210,.025),0 8px 28px rgba(0,0,0,.28); }
        .jarvis-panel-heading { color:#00bfff; font-size:.70rem; font-weight:800; letter-spacing:.14em; line-height:1.4; text-transform:uppercase; }
        .jarvis-muted { color:#8294a5; font-weight:400; letter-spacing:.005em; }
        .jarvis-stat-track { height:5px; background:#122532; border-radius:10px; overflow:hidden; }
        .jarvis-stat-track span { display:block; height:100%; border-radius:10px; background:linear-gradient(90deg,#087fa8,#00d9ff); }
        .jarvis-config-row { display:flex; justify-content:space-between; gap:12px; padding:9px 0; font-size:.79rem; line-height:1.5; letter-spacing:.005em; border-bottom:1px solid rgba(100,180,210,.07); }
        .jarvis-config-row:last-child { border:0; }
        .jarvis-core-panel { min-height:590px; display:flex; flex-direction:column; }
        .jarvis-core-stage { min-height:420px; display:flex; flex:1; align-items:center; justify-content:center; flex-direction:column; position:relative; overflow:hidden; }
        .jarvis-core-stage:before { content:""; position:absolute; width:min(75vw,520px); aspect-ratio:1; border-radius:50%; background:radial-gradient(circle,rgba(0,160,235,.12),transparent 68%); }
        .jarvis-orb-wrap { width:min(100%,390px); height:310px; position:relative; z-index:1; }
        .jarvis-wordmark { color:#00bfff; font-family:Inter,"Segoe UI",sans-serif; font-size:1.7rem; font-weight:800; line-height:1.2; letter-spacing:.32em; text-shadow:0 0 18px rgba(0,190,255,.8); padding-left:.32em; }
        .jarvis-feed { max-height:310px; overflow:auto; scrollbar-color:#14536c #07101a; }
        .jarvis-feed-item { background:#080f16; border:1px solid rgba(0,165,215,.16); border-radius:10px; padding:11px 12px; margin-bottom:9px; line-height:1.6; }
        .jarvis-feed-user { border-color:rgba(0,190,255,.3); background:rgba(0,120,170,.10); }
        .jarvis-command-dock { background:#080f16; border:1px solid rgba(0,190,255,.52); border-radius:12px; box-shadow:0 0 24px rgba(0,150,220,.22),inset 0 0 14px rgba(0,150,220,.05); }
        .jarvis-command-input { width:100%; min-width:0; border:0; outline:0; background:transparent; color:#effaff; font-size:.96rem; font-weight:450; letter-spacing:.005em; line-height:1.5; }
        .jarvis-command-input::placeholder { color:#718495; }
        .jarvis-action-btn { border:0; background:transparent; color:#00c8ff; padding:7px; display:inline-flex; align-items:center; justify-content:center; }
        .jarvis-action-btn:disabled { opacity:.35; cursor:not-allowed; }
        .jarvis-memory-row { border-bottom:1px solid rgba(100,180,210,.08); padding:14px 0; }
        .jarvis-memory-row:last-child { border-bottom:0; }
        .jarvis-user-message { margin-left:auto; background:rgba(0,116,160,.15); border:1px solid rgba(0,190,255,.25); border-radius:12px 12px 3px 12px; font-size:.91rem; line-height:1.7; letter-spacing:.002em; }
        .jarvis-assistant-message { margin-right:auto; background:#08111a; border:1px solid rgba(0,170,220,.17); border-radius:12px 12px 12px 3px; font-size:.91rem; line-height:1.7; letter-spacing:.002em; }
        .jarvis-modal-backdrop { position:fixed; inset:0; z-index:1000; display:grid; place-items:center; background:rgba(0,0,0,.72); padding:18px; }
        .jarvis-settings-card { width:min(100%,420px); background:#07111b; border:1px solid rgba(0,190,255,.35); border-radius:16px; padding:22px; box-shadow:0 0 35px rgba(0,150,220,.18); }
        .jarvis-memory-card { background:linear-gradient(145deg,rgba(5,15,24,.98),rgba(3,9,15,.98)); border:1px solid rgba(0,174,226,.22); border-radius:13px; padding:14px; min-height:100%; }
        .jarvis-memory-control { background:#07111a!important; color:#eaf7ff!important; border:1px solid rgba(0,174,226,.25)!important; border-radius:9px!important; font-size:.84rem!important; }
        .jarvis-memory-control:focus { border-color:rgba(0,200,255,.7)!important; box-shadow:0 0 0 .18rem rgba(0,190,255,.10)!important; }
        .jarvis-memory-control::placeholder { color:#718495!important; }
        .jarvis-memory-entry { background:rgba(7,17,26,.88); border:1px solid rgba(0,174,226,.14); border-radius:10px; padding:13px; }
        .jarvis-memory-action { display:inline-flex; align-items:center; justify-content:center; gap:6px; border:1px solid rgba(0,190,255,.24); background:rgba(0,130,180,.08); color:#8edfff; border-radius:8px; padding:6px 9px; font-size:.75rem; }
        .jarvis-memory-action:hover { background:rgba(0,150,210,.18); color:#fff; }
        .jarvis-memory-modal { width:min(100%,520px); background:#07111b; border:1px solid rgba(0,190,255,.35); border-radius:16px; padding:22px; box-shadow:0 0 35px rgba(0,150,220,.18); }
        .jarvis-evolution-card { background:rgba(7,17,26,.88); border:1px solid rgba(0,174,226,.16); border-radius:11px; padding:14px; height:100%; }
        .jarvis-evolution-rule { color:#dcecf5; font-size:.86rem; line-height:1.65; overflow-wrap:anywhere; }
        .jarvis-evolution-status { font-size:.66rem; font-weight:800; letter-spacing:.09em; border-radius:999px; padding:4px 8px; }
        .jarvis-evolution-status.pending { color:#ffd58a; background:rgba(230,160,40,.10); border:1px solid rgba(230,160,40,.25); }
        .jarvis-evolution-status.approved { color:#73e6b5; background:rgba(0,190,120,.10); border:1px solid rgba(0,190,120,.25); }
        .jarvis-evolution-status.rejected { color:#ff9ba9; background:rgba(240,80,100,.10); border:1px solid rgba(240,80,100,.25); }
        @media(max-width:991px) { .jarvis-core-panel{min-height:520px}.jarvis-core-stage{min-height:350px}.jarvis-top-meta.hide-small{display:none!important} }
        @media(max-width:575px) {
          .jarvis-topbar{height:auto;min-height:58px}
          .jarvis-wordmark{font-size:1.25rem}
          .jarvis-core-stage{min-height:320px}
          .jarvis-orb-wrap{height:250px}
          .jarvis-app{font-size:13px}
          .jarvis-panel-heading{font-size:.66rem}
          .jarvis-config-row{font-size:.76rem}
        }

        .jarvis-dashboard-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 8px 13px;
          color: #55dcff;
          background: rgba(0, 150, 210, .10);
          border: 1px solid rgba(0, 190, 255, .30);
          border-radius: 8px;
          text-decoration: none;
          font-size: .78rem;
          font-weight: 600;
          transition: all .2s ease;
        }
        .jarvis-dashboard-link:hover {
          color: #fff;
          background: rgba(0, 170, 230, .20);
          border-color: #00c8ff;
          box-shadow: 0 0 16px rgba(0, 190, 255, .15);
        }
        @media(max-width: 575px) {
          .jarvis-dashboard-link { padding: 8px; }
          .jarvis-dashboard-link span { display: none; }
        }

        /* Premium JARVIS visual refresh — presentation only */
        .jarvis-app {
          background:
            radial-gradient(ellipse at 50% 0%, rgba(0, 180, 255, .12), transparent 38%),
            radial-gradient(ellipse at 100% 70%, rgba(91, 65, 190, .10), transparent 34%),
            #02050b;
          min-height: 100vh;
        }
        .jarvis-desktop {
          background:
            radial-gradient(ellipse at 50% 30%, rgba(0, 130, 210, .105), transparent 46%),
            radial-gradient(ellipse at 5% 85%, rgba(0, 190, 255, .045), transparent 28%),
            transparent;
          padding-top: 22px !important;
          padding-bottom: 36px !important;
        }
        .jarvis-topbar {
          position: sticky;
          top: 0;
          z-index: 50;
          height: 66px;
          padding-left: clamp(18px, 3vw, 48px) !important;
          padding-right: clamp(18px, 3vw, 48px) !important;
          background: rgba(3, 7, 14, .82);
          backdrop-filter: blur(18px);
          border-bottom: 1px solid rgba(65, 190, 255, .17);
          box-shadow: 0 8px 32px rgba(0, 0, 0, .18);
        }
        .jarvis-topbar > div:first-child span {
          font-size: .92rem;
          text-shadow: 0 0 20px rgba(0, 190, 255, .35);
        }
        .jarvis-panel {
          position: relative;
          background: linear-gradient(145deg, rgba(10, 20, 32, .88), rgba(4, 10, 18, .94));
          border: 1px solid rgba(72, 183, 235, .19);
          border-radius: 17px;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .035),
            0 16px 42px rgba(0, 0, 0, .24),
            0 0 28px rgba(0, 155, 220, .035);
          backdrop-filter: blur(14px);
          transition: border-color .25s ease, transform .25s ease, box-shadow .25s ease;
        }
        .jarvis-panel:hover {
          border-color: rgba(0, 195, 255, .31);
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, .045),
            0 18px 46px rgba(0, 0, 0, .30),
            0 0 30px rgba(0, 170, 255, .065);
        }
        .jarvis-panel-heading {
          color: #37d4ff;
          font-size: .68rem;
          letter-spacing: .17em;
          text-shadow: 0 0 14px rgba(0, 190, 255, .18);
        }
        .jarvis-muted { color: #91a4b8; }
        .jarvis-core-panel {
          min-height: 620px;
          overflow: hidden;
          background:
            radial-gradient(ellipse at 50% 43%, rgba(0, 145, 225, .12), transparent 48%),
            linear-gradient(155deg, rgba(8, 19, 31, .96), rgba(3, 8, 15, .98));
          border-color: rgba(0, 190, 255, .28);
          box-shadow:
            inset 0 0 60px rgba(0, 130, 220, .045),
            0 20px 60px rgba(0, 0, 0, .34),
            0 0 44px rgba(0, 150, 255, .06);
        }
        .jarvis-core-panel:before {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: .22;
          background-image: linear-gradient(rgba(75, 180, 230, .045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(75, 180, 230, .045) 1px, transparent 1px);
          background-size: 34px 34px;
          mask-image: radial-gradient(ellipse at center, black, transparent 75%);
        }
        .jarvis-core-stage {
          min-height: 455px;
          isolation: isolate;
        }
        .jarvis-core-stage:before {
          width: min(82vw, 610px);
          background: radial-gradient(circle, rgba(0, 175, 255, .17), rgba(0, 115, 210, .055) 38%, transparent 70%);
          filter: blur(5px);
        }
        .jarvis-orb-wrap {
          width: min(100%, 430px);
          height: 340px;
          filter: drop-shadow(0 0 28px rgba(0, 180, 255, .14));
        }
        .jarvis-wordmark {
          font-size: clamp(1.65rem, 2.2vw, 2.15rem);
          letter-spacing: .38em;
          color: #4bdcff;
          text-shadow: 0 0 10px rgba(0, 195, 255, .72), 0 0 34px rgba(0, 155, 255, .34);
        }
        .jarvis-command-dock {
          position: relative;
          z-index: 2;
          min-height: 62px;
          padding-left: 18px !important;
          padding-right: 14px !important;
          border: 1px solid rgba(53, 199, 255, .45);
          border-radius: 15px;
          background: rgba(5, 16, 27, .92);
          box-shadow: 0 0 0 4px rgba(0, 160, 230, .035), 0 12px 35px rgba(0, 0, 0, .22), inset 0 0 20px rgba(0, 155, 230, .045);
          transition: border-color .2s ease, box-shadow .2s ease;
        }
        .jarvis-command-dock:focus-within {
          border-color: rgba(0, 215, 255, .8);
          box-shadow: 0 0 0 4px rgba(0, 180, 255, .08), 0 0 32px rgba(0, 170, 255, .13);
        }
        .jarvis-command-input { font-size: 1rem; }
        .jarvis-action-btn {
          border-radius: 9px;
          transition: background .2s ease, transform .2s ease, color .2s ease;
        }
        .jarvis-action-btn:hover:not(:disabled) {
          color: #fff;
          background: rgba(0, 185, 255, .13);
          transform: translateY(-1px);
        }
        .jarvis-memory-action {
          border-radius: 9px;
          padding: 7px 11px;
          background: linear-gradient(135deg, rgba(0, 155, 210, .12), rgba(0, 95, 155, .07));
          transition: all .2s ease;
        }
        .jarvis-memory-action:hover:not(:disabled) {
          border-color: rgba(0, 210, 255, .55);
          box-shadow: 0 0 18px rgba(0, 175, 255, .10);
          transform: translateY(-1px);
        }
        .jarvis-memory-entry, .jarvis-evolution-card {
          border-radius: 13px;
          border-color: rgba(70, 180, 230, .18);
          background: linear-gradient(145deg, rgba(10, 23, 36, .88), rgba(5, 12, 21, .92));
        }
        .jarvis-feed-item, .jarvis-user-message, .jarvis-assistant-message {
          backdrop-filter: blur(8px);
        }
        .jarvis-stat-track {
          height: 6px;
          background: rgba(85, 135, 165, .13);
        }
        .jarvis-stat-track span {
          box-shadow: 0 0 12px rgba(0, 195, 255, .42);
        }
        .jarvis-settings-card, .jarvis-memory-modal {
          background: linear-gradient(145deg, #0b1a2a, #050c15);
          border-color: rgba(0, 190, 255, .38);
          box-shadow: 0 24px 80px rgba(0, 0, 0, .55), 0 0 35px rgba(0, 150, 230, .12);
        }
        .jarvis-modal-backdrop { backdrop-filter: blur(9px); }
        .jarvis-app .alert-danger {
          color: #ffd9df;
          background: rgba(112, 27, 48, .28);
          border: 1px solid rgba(255, 100, 130, .35);
          border-radius: 11px;
        }
        @media(min-width: 1400px) {
          .jarvis-desktop { padding-left: clamp(24px, 3vw, 58px) !important; padding-right: clamp(24px, 3vw, 58px) !important; }
          .jarvis-core-panel { min-height: 650px; }
        }
        @media(max-width: 991px) {
          .jarvis-core-panel { min-height: 560px; }
          .jarvis-core-stage { min-height: 390px; }
        }
        @media(max-width: 575px) {
          .jarvis-topbar { padding-left: 14px !important; padding-right: 14px !important; }
          .jarvis-core-panel { min-height: 500px; }
          .jarvis-core-stage { min-height: 330px; }
          .jarvis-orb-wrap { height: 250px; }
          .jarvis-desktop { padding-left: 12px !important; padding-right: 12px !important; }
        }
      `}</style>

      {/* Compact desktop title/status bar */}
      <header className="jarvis-topbar d-flex align-items-center justify-content-between px-3 px-lg-4 gap-3">
        <div className="d-flex align-items-center gap-2">
          <BrainCircuit size={25} color="#00c8ff" />
          <span className="fw-bold" style={{ color: "#00c8ff", letterSpacing: ".16em" }}>J.A.R.V.I.S</span>
        </div>
        <div className="d-flex align-items-center justify-content-center gap-3 gap-lg-5 flex-grow-1">
          <span className="jarvis-top-meta d-none d-sm-inline">● <span style={{ color: "#00d69a" }}>ONLINE</span></span>
          <span className="jarvis-top-meta">
            {clock
              ? clock.toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })
              : "--:--:--"}
          </span>
          <span className="jarvis-top-meta hide-small d-none d-md-inline">
            {clock
              ? clock.toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })
              : "Loading date..."}
          </span>
        </div>
        <div className="d-flex align-items-center gap-2">
          <span className="jarvis-top-meta d-none d-sm-inline">SYSTEM ONLINE</span>
          <a
            href="/dashboard"
            className="jarvis-dashboard-link"
            aria-label="Go to dashboard"
          >
            <LayoutDashboard size={16} />
            <span>Dashboard</span>
          </a>
          <button
            type="button"
            className="jarvis-action-btn"
            aria-label="Open settings"
            onClick={() => setShowSettings(true)}
          >
            <Settings size={18} />
          </button>
        </div>
      </header>

      <div className="jarvis-desktop px-3 px-lg-4 py-3">
        <div className="row g-3 align-items-stretch">
          {/* Left rail: greeting, live system stats and configuration */}
          <aside className="col-lg-3 col-xl-3">
            <div className="d-flex flex-column gap-3 h-100">
              <section className="jarvis-panel p-3">
                <div className="d-flex align-items-start justify-content-between">
                  <div>
                    <div className="jarvis-panel-heading mb-2">
                      GOOD{" "}
                      {!clock
                        ? "DAY"
                        : clock.getHours() < 12
                          ? "MORNING"
                          : clock.getHours() < 18
                            ? "AFTERNOON"
                            : "EVENING"}
                    </div>
                    <div className="fw-semibold">Welcome back.</div>
                    <div className="small jarvis-muted mt-1">How can I help you today?</div>
                  </div>
                  <Sparkles size={17} color="#00c8ff" />
                </div>
              </section>

              <section className="jarvis-panel p-3 flex-grow-1">
                <div className="jarvis-panel-heading mb-3"><Activity size={13} className="me-2" />SYSTEM STATS</div>
                <div className="mb-3">
                  <div className="d-flex justify-content-between small mb-2"><span className="jarvis-muted">AI ENGINE</span><span style={{ color: "#00d9ff" }}>CUSTOM LOGIC</span></div>
                  <div className="jarvis-stat-track"><span style={{ width: "100%" }} /></div>
                </div>
                <div className="mb-3">
                  <div className="d-flex justify-content-between small mb-2"><span className="jarvis-muted">VOICE ENGINE</span><span style={{ color: "#00d9ff" }}>{statusLabel[status]}</span></div>
                  <div className="jarvis-stat-track"><span style={{ width: status === "idle" ? "28%" : status === "listening" ? "72%" : "100%" }} /></div>
                </div>
                <div className="mb-4">
                  <div className="d-flex justify-content-between small mb-2"><span className="jarvis-muted">CONVERSATION</span><span style={{ color: "#00d9ff" }}>{history.length} MSG</span></div>
                  <div className="jarvis-stat-track"><span style={{ width: `${Math.min(100, history.length * 5)}%` }} /></div>
                </div>
                <div className="border-top pt-3" style={{ borderColor: "rgba(100,180,210,.15)!important" }}>
                  <div className="jarvis-panel-heading mb-2"><Cpu size={13} className="me-2" />AI CONFIGURATION</div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">AI Engine</span><span>JARVIS Core</span></div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Language</span><span>English (India)</span></div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Voice</span><span style={{ color: "#00c8ff" }}>Browser Speech</span></div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Memory</span><span style={{ color: "#00c8ff" }}>MongoDB</span></div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Learning</span><span style={{ color: "#00c8ff" }}>Evolution API</span></div>
                </div>
              </section>
            </div>
          </aside>

          {/* Center: glowing JARVIS core and command dock */}
          <section className="col-lg-6 col-xl-6">
            <div className="jarvis-panel jarvis-core-panel p-3 p-md-4">
              <div className="d-flex justify-content-between align-items-center">
                <span className="jarvis-panel-heading">CENTRAL INTELLIGENCE CORE</span>
                <span className="jarvis-top-meta"><CircleDot size={11} className="me-1" color={status === "idle" ? "#00d69a" : "#00c8ff"} />{statusLabel[status]}</span>
              </div>
              <div className="jarvis-core-stage">
                <div className="jarvis-orb-wrap"><JarvisOrb status={status} /></div>
                <div className="text-center position-relative" style={{ zIndex: 2, marginTop: -4 }}>
                  <div className="jarvis-wordmark">J.A.R.V.I.S</div>
                  <div className="small jarvis-muted mt-2">{statusText[status]}</div>
                  <div className="small mt-1" style={{ color: "#59788b" }}>{status === "listening" ? "Listening for your command..." : status === "thinking" ? "Processing your instruction..." : status === "speaking" ? "Responding to your request..." : "Listening for wake words..."}</div>
                </div>
              </div>
              {transcript && <div className="small jarvis-muted text-center mb-2">VOICE INPUT: <span className="text-white">{transcript}</span></div>}
              {error && (
                <div className="alert alert-danger py-2 small mb-2">
                  <div>{error}</div>
                  {(error.toLowerCase().includes("login") || error.toLowerCase().includes("session")) && (
                    <div className="d-flex flex-wrap gap-3 mt-2">
                      <a href="/login" className="small fw-semibold" style={{ color: "#8fe8ff", textDecoration: "none" }}>Sign in to JARVIS →</a>
                      <a href="/signup" className="small fw-semibold" style={{ color: "#8fe8ff", textDecoration: "none" }}>Create an account →</a>
                    </div>
                  )}
                </div>
              )}
              <form onSubmit={handleTextSubmit} className="jarvis-command-dock d-flex align-items-center gap-2 px-3 py-2 mt-auto">
                <input className="jarvis-command-input py-2" value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Type here..." aria-label="Type a command" disabled={!sessionId || status === "thinking" || status === "speaking"} />
                <button type="button" className="jarvis-action-btn" onClick={handleMicrophone} disabled={!sessionId || status === "thinking" || status === "speaking"} aria-label={status === "listening" ? "Stop microphone" : "Start microphone"}>{status === "listening" ? <MicOff size={18} color="#ff647c" /> : <Mic size={18} />}</button>
                <button type="submit" className="jarvis-action-btn" disabled={!draft.trim() || !sessionId || status === "thinking" || status === "speaking"} aria-label="Send command"><Send size={18} /></button>
              </form>
              <div className="d-flex justify-content-between small jarvis-muted mt-2 px-1"><span><Mic size={11} className="me-1" />Voice + text commands enabled</span><span>ENTER TO SEND</span></div>
            </div>
          </section>

          {/* Right rail: conversation, events and reminders */}
          <aside className="col-lg-3 col-xl-3">
            <div className="d-flex flex-column gap-3 h-100">
              <section className="jarvis-panel p-3">
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <div className="jarvis-panel-heading"><MessageCircle size={13} className="me-2" />CONVERSATION</div>
                  <span className="jarvis-top-meta">{history.length} MSG</span>
                </div>
                {history.length === 0 ? <div className="small jarvis-muted py-3">No conversation yet. Give JARVIS your first command.</div> : (
                  <div className="jarvis-feed">
                    {history.slice(-6).map((item, index) => (
                      <div key={`${history.length - 6 + index}-${item.role}`} className={`jarvis-feed-item ${item.role === "user" ? "jarvis-feed-user" : ""}`}>
                        <div className="small mb-1" style={{ color: "#00c8ff", fontWeight: 700 }}>{item.role === "user" ? "YOU" : "JARVIS"}</div>
                        <div className="small" style={{ color: "#e7f4fb", overflowWrap: "anywhere" }}>{item.content}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="jarvis-panel p-3">
                <div className="jarvis-panel-heading mb-3"><CalendarDays size={13} className="me-2" />TODAY&apos;S EVENTS</div>
                <div className="small jarvis-muted py-2">No events scheduled. Your calendar can be connected here later.</div>
              </section>

              <section className="jarvis-panel p-3 flex-grow-1">
                <div className="jarvis-panel-heading mb-3"><Clock3 size={13} className="me-2" />REMINDERS</div>
                <div className="small jarvis-muted py-2">No reminders yet. Reminder management can be added to your assistant workflow.</div>
                <div className="border-top mt-3 pt-3" style={{ borderColor: "rgba(100,180,210,.12)!important" }}>
                  <div className="jarvis-panel-heading mb-2">QUICK SYSTEM INFO</div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Session</span><span style={{ color: "#00d9ff" }}>{sessionId ? "ACTIVE" : "STARTING"}</span></div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Saved messages</span><span>{history.length}</span></div>
                  <div className="jarvis-config-row"><span className="jarvis-muted">Current state</span><span>{statusLabel[status]}</span></div>
                </div>
              </section>
            </div>
          </aside>
        </div>

        {/* Saved knowledge memory center */}
        <section className="jarvis-panel p-3 p-md-4 mt-3">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <div>
              <div className="jarvis-panel-heading mb-1"><Database size={13} className="me-2" />LONG-TERM MEMORY</div>
              <h5 className="mb-1">Memory Center</h5>
              <div className="small jarvis-muted">Facts JARVIS has saved for this session.</div>
            </div>
            <div className="d-flex align-items-center gap-2">
              <span className="jarvis-top-meta">{memories.length} MEMORIES</span>
              <button type="button" className="jarvis-memory-action" onClick={openAddMemory}>
                <Plus size={14} /> Add memory
              </button>
            </div>
          </div>

          <div className="row g-2 mb-3">
            <div className="col-md-8">
              <div className="position-relative">
                <Search size={15} color="#7193a8" className="position-absolute" style={{ left: 12, top: 12 }} />
                <input
                  className="form-control jarvis-memory-control ps-5"
                  value={memorySearch}
                  onChange={(event) => setMemorySearch(event.target.value)}
                  placeholder="Search saved memories or keywords..."
                  aria-label="Search memories"
                />
              </div>
            </div>
            <div className="col-md-4">
              <select
                className="form-select jarvis-memory-control"
                value={memoryCategory}
                onChange={(event) => setMemoryCategory(event.target.value)}
                aria-label="Filter memories by category"
              >
                <option value="all">All categories</option>
                {memoryCategories.map((category) => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>
          </div>

          {memoryError && <div className="alert alert-danger py-2 small">{memoryError}</div>}

          {memoryLoading ? (
            <div className="text-center py-4 small jarvis-muted"><RefreshCw size={16} className="me-2" />Loading memories...</div>
          ) : memories.length === 0 ? (
            <div className="text-center py-5">
              <Database size={27} color="#17627e" className="mb-2" />
              <div className="fw-semibold mb-1">No saved memories found</div>
              <div className="small jarvis-muted mb-3">
                {memorySearch || memoryCategory !== "all"
                  ? "Try changing your search or category filter."
                  : "Tell JARVIS to remember something, or add a memory manually."}
              </div>
              <button type="button" className="jarvis-memory-action" onClick={openAddMemory}>
                <Plus size={14} /> Create first memory
              </button>
            </div>
          ) : (
            <div className="row g-3">
              {memories.map((memory) => (
                <div className="col-md-6 col-xl-4" key={memory._id}>
                  <article className="jarvis-memory-entry h-100 d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                      <span className="badge rounded-pill" style={{ color: "#64dcff", background: "rgba(0,170,220,.12)", border: "1px solid rgba(0,190,255,.2)" }}>
                        {(memory.category || "general").toUpperCase()}
                      </span>
                      <span className="jarvis-top-meta">{memory.updatedAt ? new Date(memory.updatedAt).toLocaleDateString("en-IN") : ""}</span>
                    </div>
                    <p className="mb-3 flex-grow-1" style={{ color: "#dcecf5", fontSize: ".88rem", lineHeight: 1.7, overflowWrap: "anywhere" }}>
                      {memory.fact}
                    </p>
                    {memory.keywords?.length > 0 && (
                      <div className="d-flex flex-wrap gap-1 mb-3">
                        {memory.keywords.map((keyword) => (
                          <span key={keyword} className="small" style={{ color: "#7799ad", background: "rgba(100,160,190,.08)", borderRadius: 5, padding: "2px 6px", fontSize: ".68rem" }}>
                            #{keyword}
                          </span>
                        ))}
                      </div>
                    )}
                    <div className="d-flex justify-content-end gap-2 border-top pt-2" style={{ borderColor: "rgba(100,180,210,.10)!important" }}>
                      <button type="button" className="jarvis-memory-action" onClick={() => openEditMemory(memory)} aria-label="Edit memory">
                        <Pencil size={12} /> Edit
                      </button>
                      <button type="button" className="jarvis-memory-action" onClick={() => void deleteMemory(memory)} aria-label="Delete memory">
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Self-evolution center */}
        <section className="jarvis-panel p-3 p-md-4 mt-3">
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-3">
            <div>
              <div className="jarvis-panel-heading mb-1"><Lightbulb size={13} className="me-2" />SELF-IMPROVEMENT ENGINE</div>
              <h5 className="mb-1">Evolution Center</h5>
              <div className="small jarvis-muted">Review suggested response rules. Only approved rules are activated.</div>
            </div>
            <div className="d-flex flex-wrap gap-2">
              <span className="jarvis-top-meta">{evolutionItems.length} PROPOSALS</span>
              <span className="jarvis-top-meta" style={{ color: "#f4c779" }}>
                {evolutionItems.filter((item) => item.status === "pending").length} PENDING
              </span>
              <span className="jarvis-top-meta" style={{ color: "#73e6b5" }}>
                {evolutionItems.filter((item) => item.status === "approved").length} APPROVED
              </span>
            </div>
          </div>

          {evolutionError && <div className="alert alert-danger py-2 small">{evolutionError}</div>}

          {evolutionLoading ? (
            <div className="text-center py-4 small jarvis-muted">
              <RefreshCw size={15} className="me-2" />Loading evolution proposals...
            </div>
          ) : evolutionItems.length === 0 ? (
            <div className="text-center py-5">
              <Lightbulb size={27} color="#17627e" className="mb-2" />
              <div className="fw-semibold mb-1">No evolution proposals yet</div>
              <div className="small jarvis-muted">
                Rate JARVIS responses as helpful or not helpful in the conversation archive.
                Feedback can generate proposals for your review.
              </div>
            </div>
          ) : (
            <div className="row g-3">
              {evolutionItems.map((proposal) => (
                <div className="col-md-6 col-xl-4" key={proposal._id}>
                  <article className="jarvis-evolution-card d-flex flex-column">
                    <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
                      <span className={`jarvis-evolution-status ${proposal.status}`}>
                        {proposal.status.toUpperCase()}
                      </span>
                      <span className="jarvis-top-meta">
                        {Math.round(proposal.confidence * 100)}% CONFIDENCE
                      </span>
                    </div>

                    <div className="small jarvis-muted mb-1">OBSERVED ISSUE</div>
                    <p className="small mb-3" style={{ color: "#dcecf5", lineHeight: 1.6 }}>
                      {proposal.problem}
                    </p>

                    <div className="small jarvis-muted mb-1">PROPOSED RULE</div>
                    <p className="jarvis-evolution-rule flex-grow-1">
                      {proposal.proposedRule}
                    </p>

                    <div className="d-flex justify-content-between align-items-center gap-2 border-top pt-3 mt-2"
                      style={{ borderColor: "rgba(100,180,210,.10)!important" }}>
                      <span className="jarvis-top-meta">
                        {proposal.createdAt
                          ? new Date(proposal.createdAt).toLocaleDateString("en-IN")
                          : ""}
                      </span>

                      {proposal.status === "pending" ? (
                        <div className="d-flex gap-2">
                          <button
                            type="button"
                            className="jarvis-memory-action"
                            disabled={evolutionActionId !== null}
                            onClick={() => void updateEvolutionProposal(proposal._id, "approve")}
                          >
                            <Check size={12} /> Approve
                          </button>
                          <button
                            type="button"
                            className="jarvis-memory-action"
                            disabled={evolutionActionId !== null}
                            onClick={() => void updateEvolutionProposal(proposal._id, "reject")}
                          >
                            <Ban size={12} /> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="small jarvis-muted">
                          {proposal.status === "approved" ? "Rule activated" : "Proposal declined"}
                        </span>
                      )}
                    </div>
                  </article>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Conversation archive with response feedback */}
        <section className="jarvis-panel p-3 p-md-4 mt-3">
          <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
            <div><div className="jarvis-panel-heading mb-1"><History size={13} className="me-2" />MEMORY ARCHIVE</div><h5 className="mb-0">Conversation history</h5></div>
            <span className="small jarvis-muted">{history.length} messages stored in this session</span>
          </div>
          {history.length === 0 ? <div className="small jarvis-muted py-4 text-center">Your saved conversations will appear here.</div> : (
            <div style={{ maxHeight: 430, overflowY: "auto", paddingRight: 8 }}>
              {history.slice(-30).map((item, index) => {
                const messageIndex = Math.max(0, history.length - 30) + index;
                const selectedFeedback = feedbackByMessage[messageIndex];
                return (
                  <div key={`${messageIndex}-${item.role}`} className="jarvis-memory-row">
                    <div className={`p-3 ${item.role === "user" ? "jarvis-user-message" : "jarvis-assistant-message"}`} style={{ maxWidth: "min(760px,95%)", width: "fit-content" }}>
                      <div className="small fw-bold mb-2" style={{ color: "#00c8ff", letterSpacing: ".08em" }}>{item.role === "user" ? "YOU" : "JARVIS"}</div>
                      <div style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.content}</div>
                      {item.role === "assistant" && <div className="d-flex align-items-center flex-wrap gap-2 mt-3">
                        <span className="small jarvis-muted">Was this response helpful?</span>
                        <button type="button" className={`btn btn-sm rounded-pill ${selectedFeedback === "positive" ? "btn-success" : "btn-outline-secondary"}`} disabled={feedbackLoading === messageIndex || Boolean(selectedFeedback)} onClick={() => void submitFeedback(messageIndex, "positive")}><ThumbsUp size={12} className="me-1" />Helpful</button>
                        <button type="button" className={`btn btn-sm rounded-pill ${selectedFeedback === "negative" ? "btn-danger" : "btn-outline-secondary"}`} disabled={feedbackLoading === messageIndex || Boolean(selectedFeedback)} onClick={() => void submitFeedback(messageIndex, "negative")}><ThumbsDown size={12} className="me-1" />Not helpful</button>
                        {feedbackLoading === messageIndex && <span className="small jarvis-muted">Submitting...</span>}
                        {selectedFeedback && <span className="small" style={{ color: "#00d69a" }}>Feedback submitted</span>}
                      </div>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {memoryModalOpen && (
        <div className="jarvis-modal-backdrop" onClick={() => setMemoryModalOpen(false)}>
          <section className="jarvis-memory-modal" onClick={(event) => event.stopPropagation()}>
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div>
                <div className="jarvis-panel-heading mb-1">{editingMemory ? "UPDATE KNOWLEDGE" : "NEW KNOWLEDGE"}</div>
                <h5 className="mb-0">{editingMemory ? "Edit memory" : "Add memory"}</h5>
              </div>
              <button type="button" className="jarvis-action-btn" onClick={() => setMemoryModalOpen(false)} aria-label="Close memory form">
                <X size={19} />
              </button>
            </div>

            <form onSubmit={saveMemory}>
              <label className="form-label small jarvis-muted" htmlFor="memory-fact">Memory / fact</label>
              <textarea
                id="memory-fact"
                className="form-control jarvis-memory-control mb-3"
                rows={4}
                maxLength={1000}
                required
                value={memoryFact}
                onChange={(event) => setMemoryFact(event.target.value)}
                placeholder="Example: I prefer concise answers and practical coding examples."
              />

              <label className="form-label small jarvis-muted" htmlFor="memory-category">Category</label>
              <input
                id="memory-category"
                className="form-control jarvis-memory-control mb-3"
                maxLength={50}
                value={memoryCategoryInput}
                onChange={(event) => setMemoryCategoryInput(event.target.value)}
                placeholder="general, personal, preferences..."
              />

              <label className="form-label small jarvis-muted" htmlFor="memory-keywords">Keywords <span className="opacity-75">(comma separated)</span></label>
              <input
                id="memory-keywords"
                className="form-control jarvis-memory-control mb-3"
                value={memoryKeywordsInput}
                onChange={(event) => setMemoryKeywordsInput(event.target.value)}
                placeholder="preferences, coding, projects"
              />

              {memoryError && <div className="alert alert-danger py-2 small">{memoryError}</div>}

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="jarvis-memory-action" onClick={() => setMemoryModalOpen(false)}>Cancel</button>
                <button type="submit" className="jarvis-memory-action" disabled={memorySaving || !memoryFact.trim()}>
                  <Save size={13} /> {memorySaving ? "Saving..." : editingMemory ? "Update memory" : "Save memory"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {showSettings && <div className="jarvis-modal-backdrop" onClick={() => setShowSettings(false)}>
        <section className="jarvis-settings-card" onClick={(event) => event.stopPropagation()}>
          <div className="d-flex align-items-center justify-content-between mb-3"><h5 className="mb-0">JARVIS Settings</h5><button type="button" className="jarvis-action-btn" onClick={() => setShowSettings(false)} aria-label="Close settings">✕</button></div>
          <label className="form-label small jarvis-muted" htmlFor="jarvis-speech-rate">Speech speed: {speechRate.toFixed(1)}x</label>
          <input id="jarvis-speech-rate" className="form-range" type="range" min="0.7" max="1.3" step="0.1" value={speechRate} onChange={(event) => setSpeechRate(Number(event.target.value))} />
          <p className="small jarvis-muted mb-3">This controls browser speech synthesis speed. Voice recognition remains set to English (India).</p>
          <button type="button" className="btn btn-info w-100" onClick={() => setShowSettings(false)}>Save settings</button>
        </section>
      </div>}
    </main>
  );
}
