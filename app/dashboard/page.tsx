"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BrainCircuit, LayoutDashboard, Bot, ListTodo, CalendarDays,
  Database, MessageSquare, BookOpen, Wrench, Workflow,
  Search, Bell, Settings, UserCircle, Mic, Plus, Play,
  Activity, Zap, Globe, ChevronRight,
  ArrowUpRight, Radio, Terminal, RefreshCw, X, Sparkles,
  Trash2, Filter, LogOut, Home
} from "lucide-react";

interface Memory {
  _id: string;
  fact: string;
  category: string;
  keywords: string[];
  createdAt?: string;
  updatedAt?: string;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
}

interface EvolutionProposal {
  _id: string;
  problem: string;
  proposedRule: string;
  confidence: number;
  status: "pending" | "approved" | "rejected";
  activatedAt?: string | null;
  createdAt?: string;
}

export default function JarvisDashboard() {
  const router = useRouter();
  const [loggingOut, setLoggingOut] = useState(false);
  const [sessionId, setSessionId] = useState("");

  const [memories, setMemories] = useState<Memory[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [proposals, setProposals] = useState<EvolutionProposal[]>([]);
  const [updatingProposal, setUpdatingProposal] = useState<string | null>(null);
  const [active, setActive] = useState("Command Center");
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  const [quickNote, setQuickNote] = useState("");
  const [memoryCategory, setMemoryCategory] = useState("general");
  const [memoryKeywords, setMemoryKeywords] = useState("");

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [savingMemory, setSavingMemory] = useState(false);
  const [deletingMemory, setDeletingMemory] = useState<string | null>(null);

  const [showNote, setShowNote] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);

  const [currentDate, setCurrentDate] = useState("");
  const [currentTime, setCurrentTime] = useState("");

  // LIVE DATE AND TIME
  useEffect(() => {
    const updateDateTime = () => {
      const now = new Date();

      setCurrentDate(
        now.toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric"
        })
      );

      setCurrentTime(
        now.toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        })
      );
    };

    updateDateTime();

    const interval = setInterval(updateDateTime, 1000);

    return () => clearInterval(interval);
  }, []);

  // LOG OUT
  async function handleLogout() {
    try {
      setLoggingOut(true);

      const response = await fetch("/api/auth/logout", {
        method: "POST",
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("Unable to logout. Please try again.");
      }

      localStorage.removeItem("jarvis_session_id");
      setSessionId("");

      router.replace("/login");
      router.refresh();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Logout failed.");
    } finally {
      setLoggingOut(false);
    }
  }

  // ---------------------------------------------
  // INITIALIZE SERVER-GENERATED SESSION
  // ---------------------------------------------

  async function initializeServerSession(): Promise<string> {
    const response = await fetch("/api/chat/session", {
      method: "POST",
      credentials: "include",
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || !data.success || !data.sessionId) {
      if (response.status === 401) {
        router.replace("/login");
      }

      throw new Error(
        data.error || "Unable to initialize JARVIS session."
      );
    }

    const serverSessionId = data.sessionId as string;
    setSessionId(serverSessionId);

    // Retain compatibility with other existing client components.
    localStorage.setItem("jarvis_session_id", serverSessionId);

    return serverSessionId;
  }

  // ---------------------------------------------
  // LOAD DASHBOARD DATA
  // ---------------------------------------------

  async function loadData() {
    try {
      setLoading(true);

      // Never trust a session ID generated or selected by the browser.
      const activeSessionId = await initializeServerSession();

      const [memoryRes, chatRes, evolutionRes] = await Promise.all([
        fetch(
          `/api/knowledge?sessionId=${encodeURIComponent(activeSessionId)}`,
          { credentials: "include", cache: "no-store" }
        ),
        fetch(
          `/api/chat?sessionId=${encodeURIComponent(activeSessionId)}`,
          { credentials: "include", cache: "no-store" }
        ),
        fetch(
          `/api/evolution?sessionId=${encodeURIComponent(activeSessionId)}`,
          { credentials: "include", cache: "no-store" }
        ),
      ]);

      const memoryData = await memoryRes.json();
      const chatData = await chatRes.json();
      const evolutionData = evolutionRes.ok
        ? await evolutionRes.json()
        : { success: false, proposals: [] };

      if (!memoryRes.ok || !memoryData.success) {
        throw new Error(memoryData.message || "Unable to load memories.");
      }

      if (!chatRes.ok || !chatData.success) {
        throw new Error(chatData.error || "Unable to load conversations.");
      }

      setMemories(memoryData.memories || []);
      setMessages(chatData.messages || []);
      setProposals(
        evolutionData.success ? evolutionData.proposals || [] : []
      );
    } catch (error) {
      console.error("Dashboard loading error:", error);

      setMemories([]);
      setMessages([]);
      setProposals([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  // ADD MEMORY
  async function saveMemory() {
    if (!quickNote.trim()) return;

    try {
      setSavingMemory(true);

      const activeSessionId =
        sessionId || await initializeServerSession();

      const keywords = [
        ...new Set(
          memoryKeywords
            .split(",")
            .map(item => item.trim().toLowerCase())
            .filter(Boolean)
        )
      ];

      const response = await fetch("/api/knowledge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sessionId: activeSessionId,
          fact: quickNote.trim(),
          category: memoryCategory,
          keywords
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save memory");
      }

      setQuickNote("");
      setMemoryKeywords("");
      setMemoryCategory("general");
      setShowNote(false);

      await loadData();

    } catch (error) {
      alert(error instanceof Error ? error.message : "Save failed");
    } finally {
      setSavingMemory(false);
    }
  }

  // DELETE MEMORY
  async function deleteMemory(memoryId: string) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this memory?"
    );

    if (!confirmed) return;

    try {
      setDeletingMemory(memoryId);

      const activeSessionId =
        sessionId || await initializeServerSession();

      const response = await fetch("/api/knowledge", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          sessionId: activeSessionId,
          memoryId
        })
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to delete memory");
      }

      setMemories(prev =>
        prev.filter(memory => memory._id !== memoryId)
      );

    } catch (error) {
      alert(error instanceof Error ? error.message : "Delete failed");
    } finally {
      setDeletingMemory(null);
    }
  }

  // REVIEW EVOLUTION PROPOSAL
  async function reviewProposal(
    proposalId: string,
    action: "approve" | "reject"
  ) {
    try {
      setUpdatingProposal(proposalId);

      const activeSessionId =
        sessionId || await initializeServerSession();

      const response = await fetch("/api/evolution", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          sessionId: activeSessionId,
          proposalId,
          action,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || data.error || "Unable to review proposal.");
      }

      if (data.proposal) {
        setProposals((previous) =>
          previous.map((proposal) =>
            proposal._id === proposalId ? data.proposal : proposal
          )
        );
      } else {
        await loadData();
      }
    } catch (error) {
      alert(
        error instanceof Error
          ? error.message
          : "Proposal update failed."
      );
    } finally {
      setUpdatingProposal(null);
    }
  }

  // NAVIGATION
  const navItems = [
    { name: "Command Center", icon: LayoutDashboard },
    { name: "AI Core", icon: BrainCircuit },
    { name: "Agents", icon: Bot },
    { name: "Tasks", icon: ListTodo, count: "3" },
    { name: "Calendar", icon: CalendarDays },
    { name: "Memory", icon: Database },
    {
      name: "Evolution",
      icon: BrainCircuit,
      count: String(proposals.filter((proposal) => proposal.status === "pending").length)
    },
    {
      name: "Conversations",
      icon: MessageSquare,
      count: String(messages.filter(m => m.role === "user").length)
    },
    { name: "Knowledge Base", icon: BookOpen },
    { name: "Tools & Skills", icon: Wrench },
    { name: "Workflows", icon: Workflow }
  ];

  const recentMessages = [...messages].reverse().slice(0, 5);
  const userMessages = messages.filter(m => m.role === "user").length;

  // MEMORY FILTERING
  const memoryCategories = [
    "all",
    ...Array.from(
      new Set(memories.map(m => m.category || "general"))
    )
  ];

  const filteredMemories = memories.filter(memory => {
    const searchText = query.toLowerCase();

    const matchesSearch =
      memory.fact.toLowerCase().includes(searchText) ||
      (memory.keywords || []).some(keyword =>
        keyword.toLowerCase().includes(searchText)
      );

    const matchesCategory =
      selectedCategory === "all" ||
      (memory.category || "general") === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  const categories = [
    {
      name: "AI Core",
      value: "Active",
      icon: BrainCircuit,
      color: "#22d3ee"
    },
    {
      name: "Memory",
      value: `${memories.length} Stored`,
      icon: Database,
      color: "#48b9ed"
    },
    {
      name: "Voice",
      value: "Browser engine",
      icon: Radio,
      color: "#42d7bc"
    },
    {
      name: "Agents",
      value: "Prototype",
      icon: Bot,
      color: "#b38bff"
    },
    {
      name: "LLMs",
      value: "Custom logic",
      icon: Sparkles,
      color: "#e7b75c"
    },
    {
      name: "System",
      value: "Operational",
      icon: Activity,
      color: "#39d6a1"
    }
  ];

  return (
    <main className="jarvis-shell">

      {/* SIDEBAR */}
      <aside className={`jc-sidebar ${menuOpen ? "jc-sidebar-open" : ""}`}>

        <div className="jc-brand">
          <div className="jc-brand-icon">
            <BrainCircuit size={25}/>
          </div>

          <div>
            <div className="jc-brand-name">JARVIS</div>
            <small>COMMAND CENTER</small>
          </div>

          <button
            className="jc-close"
            onClick={() => setMenuOpen(false)}
          >
            <X size={19}/>
          </button>
        </div>

        <div className="jc-nav">
          {navItems.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`jc-nav-item ${
                  active === item.name ? "jc-nav-active" : ""
                }`}
                onClick={() => {
                  setActive(item.name);
                  setMenuOpen(false);
                }}
              >
                <Icon size={17}/>
                <span>{item.name}</span>
                {item.count && <small>{item.count}</small>}
              </button>
            );
          })}
        </div>

        <div className="jc-voice-box">
          <div className="jc-section-label">VOICE STATUS</div>

          <div className="jc-wave">
            {Array.from({length: 27}).map((_, i) => (
              <span
                key={i}
                style={{height: `${8 + (i * 17 % 19)}px`}}
              />
            ))}
          </div>

          <div className="jc-listening">
            {voiceActive ? "Listening..." : "Standby"}
          </div>

          <button
            className={`jc-mic ${voiceActive ? "jc-mic-active" : ""}`}
            onClick={() => setVoiceActive(!voiceActive)}
            title="Visual voice status toggle"
          >
            <Mic size={25}/>
          </button>

          <small className="jc-mic-hint">Voice status preview</small>
        </div>

        <button
          className="jc-focus"
          onClick={() => setActive("AI Core")}
        >
          <Zap size={14}/> Focus Mode
        </button>

        <div className="jc-sidebar-bottom">
          <div className="jc-avatar">V</div>

          <div>
            <strong>Personal Assistant</strong>
            <small>Authenticated Workspace</small>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            title="Logout"
            aria-label="Logout"
            style={{
              marginLeft: "auto",
              display: "flex",
              alignItems: "center",
              gap: "7px",
              padding: "9px",
              border: "1px solid rgba(248,113,113,0.25)",
              borderRadius: "8px",
              background: "rgba(248,113,113,0.08)",
              color: "#f87171",
              cursor: loggingOut ? "not-allowed" : "pointer",
              opacity: loggingOut ? 0.6 : 1,
            }}
          >
            <LogOut size={16} />
            <span style={{ fontSize: "11px" }}>
              {loggingOut ? "Logging out..." : "Logout"}
            </span>
          </button>
        </div>
      </aside>

      {menuOpen && (
        <button
          className="jc-backdrop"
          onClick={() => setMenuOpen(false)}
        />
      )}

      {/* MAIN */}
      <section className="jc-main">

        {/* TOPBAR */}
        <header className="jc-topbar">

          <div className="jc-top-left">
            <button
              className="jc-mobile-menu"
              onClick={() => setMenuOpen(true)}
            >
              <Terminal size={20}/>
            </button>

            <div className="jc-system-status">
              <span className="jc-green-dot"/> SYSTEM STATUS
              <strong>OPTIMAL</strong>
            </div>
          </div>

          <div className="jc-clock">
            <small>{currentDate || "Loading date..."}</small>
            <strong>{currentTime || "--:--:--"}</strong>
          </div>

          <div className="jc-top-tools">

            <Link
              href="/"
              title="Go to JARVIS Home"
              aria-label="Go to JARVIS Home"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "7px",
                padding: "9px 12px",
                border: "1px solid rgba(34,211,238,0.25)",
                borderRadius: "9px",
                background: "rgba(34,211,238,0.08)",
                color: "#67e8f9",
                textDecoration: "none",
                fontSize: "12px",
                fontWeight: 700,
                whiteSpace: "nowrap"
              }}
            >
              <Home size={16} />
              <span>Home</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              title="Logout"
              aria-label="Logout"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
                padding: "9px 11px",
                border: "1px solid rgba(248,113,113,0.3)",
                borderRadius: "9px",
                background: "rgba(248,113,113,0.08)",
                color: "#f87171",
                fontSize: "12px",
                fontWeight: 700,
                whiteSpace: "nowrap",
                cursor: loggingOut ? "not-allowed" : "pointer",
                opacity: loggingOut ? 0.6 : 1
              }}
            >
              <LogOut size={16} />
              <span>{loggingOut ? "Logging out..." : "Logout"}</span>
            </button>

            <div className="jc-search">
              <Search size={15}/>

              <input
                placeholder="Search..."
                value={query}
                onChange={e => setQuery(e.target.value)}
              />
            </div>

            <button onClick={loadData} title="Refresh">
              <RefreshCw size={17}/>
            </button>

            <button title="Notifications">
              <Bell size={17}/>
            </button>

            <button
              onClick={() => setActive("Settings")}
              title="Settings"
            >
              <Settings size={17}/>
            </button>

            <div className="jc-operator">
              <UserCircle size={20}/>
              <span>Operator</span>
            </div>

          </div>
        </header>

        {/* COMMAND CENTER */}
        {active === "Command Center" ? (

          <div className="jc-content">

            {/* TOP GRID */}
            <div className="jc-top-grid">

              {/* AI OVERVIEW */}
              <section className="jc-panel jc-core-stats">
                <div className="jc-panel-title">AI CORE OVERVIEW</div>

                {categories.map(item => {
                  const Icon = item.icon;

                  return (
                    <div className="jc-core-row" key={item.name}>
                      <div
                        className="jc-core-icon"
                        style={{color:item.color}}
                      >
                        <Icon size={16}/>
                      </div>

                      <div>
                        <strong>{item.name}</strong>
                        <small style={{color:item.color}}>
                          {item.value}
                        </small>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* HERO ORB */}
              <section className="jc-panel jc-hero">
                <div className="jc-grid-bg"/>
                <div className="jc-orbit jc-orbit-one"/>
                <div className="jc-orbit jc-orbit-two"/>

                <div className="jc-orb">
                  <div className="jc-orb-inner">
                    <div className="jc-orb-title">JARVIS</div>
                    <div className="jc-orb-subtitle">AI CORE</div>
                    <small>PERSONAL INTELLIGENCE</small>
                  </div>
                </div>

                <div className="jc-orb-floor"/>

                <div className="jc-hero-caption">
                  <span className="jc-green-dot"/>
                  CUSTOM ENGINE ACTIVE
                </div>
              </section>

              {/* INTELLIGENCE FEED */}
              <section className="jc-panel jc-feed">
                <div className="jc-panel-heading">
                  <span>LIVE INTELLIGENCE FEED</span>
                  <small>
                    <span className="jc-green-dot"/> LIVE
                  </small>
                </div>

                {[
                  {
                    icon:MessageSquare,
                    text:"Conversation history synced",
                    type:"INFO"
                  },
                  {
                    icon:Database,
                    text:`${memories.length} memories stored`,
                    type:"LIVE"
                  },
                  {
                    icon:Activity,
                    text:"Custom engine operational",
                    type:"LIVE"
                  },
                  {
                    icon:BrainCircuit,
                    text:"Knowledge retrieval available",
                    type:"INFO"
                  },
                  {
                    icon:Zap,
                    text:"Voice interface ready",
                    type:"TIP"
                  }
                ].map((item,i) => {
                  const Icon = item.icon;

                  return (
                    <div className="jc-feed-item" key={i}>
                      <div className="jc-feed-icon">
                        <Icon size={14}/>
                      </div>

                      <span>{item.text}</span>
                      <small>{item.type}</small>
                    </div>
                  );
                })}

                <button
                  className="jc-view-all"
                  onClick={() => setActive("Conversations")}
                >
                  View All Intelligence <ChevronRight size={13}/>
                </button>
              </section>

            </div>

            {/* MIDDLE GRID */}
            <div className="jc-middle-grid">

              {/* ACTIVE AGENTS */}
              <section className="jc-panel jc-agents">
                <div className="jc-panel-heading">
                  <span>ACTIVE AGENTS</span>
                  <small>PROTOTYPE</small>
                </div>

                <div className="jc-agent-grid">
                  {[
                    ["Coding Agent","Development","#34d399","</>"],
                    ["Research Agent","Available","#49c8ee","⌕"],
                    ["Memory Agent","MongoDB","#bb91ff","▤"],
                    ["Browser Agent","Standby","#eab75c","◎"],
                    ["Task Agent","Standby","#62a8ed","✓"],
                    ["System Agent","Standby","#43d6aa","◈"]
                  ].map(([name,status,color,icon]) => (
                    <div className="jc-agent-card" key={name}>
                      <div
                        className="jc-agent-icon"
                        style={{color}}
                      >
                        {icon}
                      </div>

                      <div>
                        <strong>{name}</strong>
                        <small style={{color}}>● {status}</small>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* MISSION TIMELINE */}
              <section className="jc-panel jc-timeline">
                <div className="jc-panel-heading">
                  <span>MISSION TIMELINE</span>
                  <small>TODAY</small>
                </div>

                {[
                  ["09:30","Daily system startup","Complete"],
                  ["11:00","Knowledge engine","In progress"],
                  ["14:00","Dashboard development","Upcoming"],
                  ["16:00","System improvements","Upcoming"]
                ].map((item,i) => (
                  <div className="jc-timeline-row" key={i}>
                    <small>{item[0]}</small>
                    <span className={`jc-timeline-dot dot-${i}`}/>

                    <div>
                      <strong>{item[1]}</strong>
                      <small>{item[2]}</small>
                    </div>
                  </div>
                ))}

                <div className="jc-timeline-note">
                  Illustrative project milestones
                </div>
              </section>

              {/* QUICK COMMANDS */}
              <section className="jc-panel jc-commands">
                <div className="jc-panel-heading">
                  <span>QUICK COMMANDS</span>
                </div>

                <button onClick={() => setShowNote(true)}>
                  <Plus size={15}/> Add Memory
                </button>

                <button onClick={() => setActive("Memory")}>
                  <Database size={15}/> Open Memory
                </button>

                <Link href="/">
                  <Mic size={15}/> Start Voice Chat
                </Link>

                <button onClick={loadData}>
                  <RefreshCw size={15}/> Refresh System
                </button>
              </section>

            </div>

            {/* BOTTOM GRID */}
            <div className="jc-bottom-grid">

              {/* SYSTEM MONITOR */}
              <section className="jc-panel jc-monitor">
                <div className="jc-panel-heading">
                  <span>SYSTEM MONITOR</span>
                  <small>DEMO TELEMETRY</small>
                </div>

                <div className="jc-gauges">
                  <Gauge label="CPU" value={15}/>
                  <Gauge label="RAM" value={54}/>
                  <Gauge label="DISK" value={40}/>
                </div>

                <small className="jc-monitor-note">
                  Illustrative values — actual device metrics not connected.
                </small>
              </section>

              {/* MEMORY INSIGHTS */}
              <section className="jc-panel jc-insights">
                <div className="jc-panel-heading">
                  <span>MEMORY INSIGHTS</span>
                  <small>KNOWLEDGE BASE</small>
                </div>

                <div className="jc-insights-body">
                  <div className="jc-mini-chart">

                    <svg
                      viewBox="0 0 260 95"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <linearGradient
                          id="memoryGradient"
                          x1="0"
                          x2="0"
                          y1="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#20d9ef"
                            stopOpacity=".35"
                          />
                          <stop
                            offset="100%"
                            stopColor="#20d9ef"
                            stopOpacity="0"
                          />
                        </linearGradient>
                      </defs>

                      <path
                        d="M0 75 L35 55 L65 68 L98 34 L130 46 L164 23 L194 38 L230 12 L260 20 L260 95 L0 95Z"
                        fill="url(#memoryGradient)"
                      />

                      <path
                        d="M0 75 L35 55 L65 68 L98 34 L130 46 L164 23 L194 38 L230 12 L260 20"
                        fill="none"
                        stroke="#27d7ee"
                        strokeWidth="2"
                      />
                    </svg>

                    <Link href="/" className="jc-memory-map">
                      View Memory Map <ArrowUpRight size={13}/>
                    </Link>
                  </div>

                  <div className="jc-insight-stats">
                    <small>Memories</small>
                    <strong>{memories.length}</strong>

                    <small>Conversations</small>
                    <strong>{userMessages}</strong>

                    <small>Messages</small>
                    <strong>{messages.length}</strong>
                  </div>
                </div>
              </section>

              {/* ENGINE STATUS */}
              <section className="jc-panel jc-provider">
                <div className="jc-panel-heading">
                  <span>AI ENGINE STATUS</span>
                  <small>1 ACTIVE ENGINE</small>
                </div>

                <div className="jc-provider-grid">
                  {[
                    ["Custom Engine","Active",true],
                    ["MongoDB","Connected",true],
                    ["Voice Input","Browser API",true],
                    ["Speech Output","Browser API",true],
                    ["External LLM","Not connected",false],
                    ["Autonomous Agents","Planned",false]
                  ].map(([name,status,online]) => (
                    <div className="jc-provider-item" key={String(name)}>
                      <div className="jc-provider-icon">
                        <Zap size={14}/>
                      </div>

                      <div>
                        <strong>{name}</strong>
                        <small style={{
                          color:online ? "#3dd9ad" : "#8493a7"
                        }}>
                          {status}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  className="jc-view-all"
                  onClick={() => setActive("AI Core")}
                >
                  Manage Engine <ChevronRight size={13}/>
                </button>
              </section>

            </div>

            {/* BOTTOM COMMAND BAR */}
            <footer className="jc-bottom-bar">

              <div className="jc-environment">
                <span><Globe size={14}/> LOCAL SYSTEM</span>
                <span><Zap size={14}/> CUSTOM AI</span>
                <span><Database size={14}/> MONGODB</span>
              </div>

              <Link href="/" className="jc-talk-button">
                <Mic size={20}/>

                <span>
                  <strong>TALK TO JARVIS</strong>
                  <small>Launch voice assistant</small>
                </span>

                <Radio size={20}/>
              </Link>

              <button
                className="jc-briefing"
                onClick={() => setActive("Activity")}
              >
                <Play size={13}/> Activity Log
              </button>

            </footer>

          </div>

        ) : (

          /* SECONDARY PAGES */
          <div className="jc-secondary">

            <div className="jc-secondary-heading">
              <div className="jc-eyebrow">JARVIS COMMAND CENTER</div>
              <h1>{active}</h1>
              <p>Manage your personal AI workspace.</p>
            </div>

            {/* EVOLUTION CENTER */}
            {active === "Evolution" ? (
              <section className="jc-panel jc-memory-page">
                <div className="jc-panel-heading">
                  <span>SELF-EVOLUTION ENGINE</span>
                  <small>PROPOSAL REVIEW</small>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                    gap: "14px",
                    marginBottom: "24px"
                  }}
                >
                  {[
                    { label: "Total Proposals", value: proposals.length },
                    { label: "Pending", value: proposals.filter((p) => p.status === "pending").length },
                    { label: "Approved", value: proposals.filter((p) => p.status === "approved").length },
                    { label: "Rejected", value: proposals.filter((p) => p.status === "rejected").length }
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: "18px",
                        background: "rgba(34,211,238,0.06)",
                        border: "1px solid rgba(34,211,238,0.15)",
                        borderRadius: "12px"
                      }}
                    >
                      <small style={{ color: "#91a5b9" }}>{item.label}</small>
                      <h2 style={{ color: "#22d3ee", margin: "8px 0 0" }}>
                        {item.value}
                      </h2>
                    </div>
                  ))}
                </div>

                <div className="jc-panel-heading">
                  <span>EVOLUTION PROPOSALS</span>
                  <button
                    className="jc-refresh-memory"
                    onClick={loadData}
                    title="Refresh proposals"
                  >
                    <RefreshCw size={16} />
                  </button>
                </div>

                {loading ? (
                  <p className="jc-empty">Loading proposals...</p>
                ) : proposals.length === 0 ? (
                  <div className="jc-memory-empty">
                    <BrainCircuit size={34} />
                    <strong>No evolution proposals yet</strong>
                    <p>
                      JARVIS improvement proposals will appear here when the
                      evolution engine creates them.
                    </p>
                  </div>
                ) : (
                  proposals.map((proposal) => (
                    <div
                      className="jc-memory-item"
                      key={proposal._id}
                      style={{
                        alignItems: "flex-start",
                        flexWrap: "wrap",
                        marginBottom: "12px"
                      }}
                    >
                      <BrainCircuit size={20} />

                      <div style={{ flex: 1, minWidth: "180px" }}>
                        <strong>{proposal.problem}</strong>

                        <p
                          style={{
                            color: "#a7b7c9",
                            margin: "8px 0",
                            lineHeight: 1.6
                          }}
                        >
                          {proposal.proposedRule}
                        </p>

                        <small>
                          Confidence: {Math.round(proposal.confidence * 100)}%
                        </small>

                        <div style={{ marginTop: "8px" }}>
                          <span
                            style={{
                              color:
                                proposal.status === "approved"
                                  ? "#34d399"
                                  : proposal.status === "rejected"
                                  ? "#f87171"
                                  : "#fbbf24",
                              fontSize: "12px",
                              fontWeight: 700
                            }}
                          >
                            {proposal.status.toUpperCase()}
                          </span>
                        </div>

                        {proposal.status === "pending" && (
                          <div
                            style={{
                              display: "flex",
                              gap: "10px",
                              marginTop: "14px",
                              flexWrap: "wrap"
                            }}
                          >
                            <button
                              className="jc-add-button"
                              disabled={updatingProposal === proposal._id}
                              onClick={() => reviewProposal(proposal._id, "approve")}
                            >
                              {updatingProposal === proposal._id
                                ? "Updating..."
                                : "Approve Rule"}
                            </button>

                            <button
                              className="jc-delete-memory"
                              disabled={updatingProposal === proposal._id}
                              onClick={() => reviewProposal(proposal._id, "reject")}
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </section>
            ) : active === "Memory" || active === "Knowledge Base" ? (

              <section className="jc-panel jc-memory-page">

                <div className="jc-panel-heading">
                  <span>
                    SAVED KNOWLEDGE · {memories.length}
                  </span>

                  <button
                    className="jc-add-button"
                    onClick={() => setShowNote(true)}
                  >
                    <Plus size={15}/> Add Memory
                  </button>
                </div>

                {/* MEMORY SEARCH */}
                <div className="jc-memory-toolbar">
                  <div className="jc-memory-search">
                    <Search size={16}/>

                    <input
                      type="text"
                      placeholder="Search memories and keywords..."
                      value={query}
                      onChange={e => setQuery(e.target.value)}
                    />
                  </div>

                  <button
                    className="jc-refresh-memory"
                    onClick={loadData}
                    title="Refresh memories"
                  >
                    <RefreshCw size={16}/>
                  </button>
                </div>

                {/* CATEGORY FILTERS */}
                <div className="jc-memory-filters">
                  {memoryCategories.map(category => (
                    <button
                      key={category}
                      onClick={() => setSelectedCategory(category)}
                      className={
                        selectedCategory === category ? "active" : ""
                      }
                    >
                      {category === "all" ? "All Memories" : category}
                    </button>
                  ))}
                </div>

                {/* MEMORY LIST */}
                {loading ? (

                  <p className="jc-empty">Loading memories...</p>

                ) : filteredMemories.length === 0 ? (

                  <div className="jc-memory-empty">
                    <Database size={32}/>
                    <strong>No memories found</strong>
                    <p>
                      Add a new memory or try a different search.
                    </p>

                    <button
                      className="jc-add-button"
                      onClick={() => setShowNote(true)}
                    >
                      <Plus size={15}/> Create Memory
                    </button>
                  </div>

                ) : (

                  filteredMemories.map(memory => (
                    <div className="jc-memory-item" key={memory._id}>

                      <Database size={18}/>

                      <div className="jc-memory-content">
                        <strong>{memory.fact}</strong>

                        <small>
                          {(memory.category || "general").toUpperCase()}
                        </small>

                        <div className="jc-memory-keywords">
                          {(memory.keywords || []).map(keyword => (
                            <span key={keyword}>{keyword}</span>
                          ))}
                        </div>

                        {memory.updatedAt && (
                          <small className="jc-memory-date">
                            Updated: {new Date(memory.updatedAt).toLocaleDateString()}
                          </small>
                        )}
                      </div>

                      <button
                        onClick={() => deleteMemory(memory._id)}
                        disabled={deletingMemory === memory._id}
                        title="Delete memory"
                        className="jc-delete-memory"
                      >
                        {deletingMemory === memory._id
                          ? "..."
                          : <Trash2 size={17}/>
                        }
                      </button>

                    </div>
                  ))

                )}

              </section>

            ) : active === "Conversations" || active === "Activity" ? (

              /* CONVERSATIONS */
              <section className="jc-panel jc-memory-page">

                {recentMessages.length === 0 ? (

                  <p>No conversations yet.</p>

                ) : (

                  [...messages]
                    .reverse()
                    .filter(m =>
                      m.content.toLowerCase().includes(query.toLowerCase())
                    )
                    .map((m,i) => (
                      <div className="jc-memory-item" key={i}>
                        <MessageSquare size={18}/>

                        <div>
                          <strong>
                            {m.role === "user" ? "You" : "JARVIS"}
                          </strong>
                          <small>{m.content}</small>
                        </div>
                      </div>
                    ))

                )}

              </section>

            ) : (

              /* OTHER MODULES */
              <section className="jc-panel jc-memory-page">
                <BrainCircuit size={35} color="#27d9ee"/>

                <h2>{active} module</h2>

                <p>
                  This module is part of the JARVIS interface. Its backend
                  functionality will be implemented in a later development phase.
                </p>

                <Link href="/" className="jc-talk-link">
                  Open JARVIS Assistant <ChevronRight size={15}/>
                </Link>
              </section>

            )}

          </div>

        )}

      </section>

      {/* ADD MEMORY MODAL */}
      {showNote && (

        <div
          className="jc-modal-overlay"
          onClick={() => {
            if (!savingMemory) setShowNote(false);
          }}
        >

          <div
            className="jc-modal"
            onClick={e => e.stopPropagation()}
          >

            <div className="jc-modal-heading">

              <div>
                <BrainCircuit size={22}/>
                <strong>Add Knowledge</strong>
              </div>

              <button
                onClick={() => setShowNote(false)}
                disabled={savingMemory}
              >
                <X size={19}/>
              </button>

            </div>

            <p>What should JARVIS remember about you?</p>

            <textarea
              value={quickNote}
              onChange={e => setQuickNote(e.target.value)}
              placeholder="Example: I prefer Bootstrap over Tailwind..."
              maxLength={1000}
            />

            <label className="jc-form-label">CATEGORY</label>

            <select
              value={memoryCategory}
              onChange={e => setMemoryCategory(e.target.value)}
              className="jc-memory-select"
            >
              <option value="general">General</option>
              <option value="personal">Personal</option>
              <option value="preferences">Preferences</option>
              <option value="projects">Projects</option>
              <option value="work">Work</option>
              <option value="learning">Learning</option>
            </select>

            <label className="jc-form-label">KEYWORDS</label>

            <input
              value={memoryKeywords}
              onChange={e => setMemoryKeywords(e.target.value)}
              placeholder="bootstrap, frontend, development"
              className="jc-memory-input"
            />

            <button
              className="jc-save-button"
              onClick={saveMemory}
              disabled={!quickNote.trim() || savingMemory}
            >
              <Database size={16}/>
              {savingMemory ? "Saving..." : "Save to Memory"}
            </button>

          </div>
        </div>

      )}

    </main>
  );
}

// SYSTEM GAUGE
function Gauge({
  label,
  value
}: {
  label: string;
  value: number;
}) {
  const circumference = 2 * Math.PI * 31;

  return (
    <div className="jc-gauge">

      <svg viewBox="0 0 80 80">

        <circle
          cx="40"
          cy="40"
          r="31"
          className="jc-gauge-track"
        />

        <circle
          cx="40"
          cy="40"
          r="31"
          className="jc-gauge-progress"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1-value/100)}
        />

      </svg>

      <div className="jc-gauge-value">
        <strong>{value}%</strong>
      </div>

      <small>{label}</small>

    </div>
  );
}