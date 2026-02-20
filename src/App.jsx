import { useState, useEffect, useRef, useCallback } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer } from "recharts";

// ─── Constants ───────────────────────────────────────────────
const DEFAULT_GOAL = 2500000;
const OPENAI_API_KEY = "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";
const SYSTEM_PROMPT = `You are a knowledgeable and encouraging financial advisor. The user's goal is to save 25 Lakh Rupees (₹25,00,000). Answer their questions regarding market trends, savings strategies, budgeting, and financial advice. Keep answers concise and actionable. Use the Indian Rupee (₹) and Indian numbering system when referencing amounts.`;

// ─── Indian Currency Formatter ───────────────────────────────
function formatINR(value) {
  const abs = Math.abs(Math.round(value));
  const s = abs.toString();
  if (s.length <= 3) return "₹" + s;
  const last3 = s.slice(-3);
  let rem = s.slice(0, -3);
  const groups = [];
  while (rem.length > 2) {
    groups.unshift(rem.slice(-2));
    rem = rem.slice(0, -2);
  }
  if (rem) groups.unshift(rem);
  return (value < 0 ? "-" : "") + "₹" + groups.join(",") + "," + last3;
}

// ─── Persistent Storage helpers ──────────────────────────────
async function loadStorage(key, fallback) {
  try {
    const result = await window.storage.get(key);
    return result ? JSON.parse(result.value) : fallback;
  } catch {
    return fallback;
  }
}
async function saveStorage(key, data) {
  try {
    await window.storage.set(key, JSON.stringify(data));
  } catch (e) {
    console.error("Storage save failed:", e);
  }
}

// ─── Fonts ──────────────────────────────────────────────────
const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,500;0,9..40,700;1,9..40,400&family=JetBrains+Mono:wght@400;600&display=swap";

// ─── Colors ─────────────────────────────────────────────────
const C = {
  bg: "#0b0d14",
  card: "rgba(255,255,255,0.04)",
  cardBorder: "rgba(255,255,255,0.07)",
  saved: "#2dd4a0",
  remaining: "#1c1f2e",
  accent: "#6c5ce7",
  accentLight: "#a78bfa",
  textPrimary: "#f0f0f5",
  textSecondary: "rgba(240,240,245,0.5)",
  textMuted: "rgba(240,240,245,0.3)",
  userBubble: "#2e3a6e",
  aiBubble: "rgba(255,255,255,0.06)",
  inputBg: "rgba(255,255,255,0.07)",
  danger: "rgba(239,68,68,0.15)",
};

// ─── Main App ───────────────────────────────────────────────
export default function SavingsGoalAI() {
  const [entries, setEntries] = useState([]);
  const [goal, setGoal] = useState(DEFAULT_GOAL);
  const [amountText, setAmountText] = useState("");
  const [descText, setDescText] = useState("");
  const [chatOpen, setChatOpen] = useState(false);
  const [animProgress, setAnimProgress] = useState(0);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState("");
  const [loaded, setLoaded] = useState(false);

  // Load persisted data on mount
  useEffect(() => {
    (async () => {
      const savedData = await loadStorage("savings-app-data", null);
      if (savedData) {
        if (savedData.entries) setEntries(savedData.entries);
        if (savedData.goal) setGoal(savedData.goal);
      }
      setLoaded(true);
      setTimeout(() => setAnimProgress(1), 100);
    })();
  }, []);

  // Persist entries + goal whenever they change
  useEffect(() => {
    if (!loaded) return;
    saveStorage("savings-app-data", { entries, goal });
  }, [entries, goal, loaded]);

  const totalSaved = entries.reduce((sum, e) => sum + e.amount, 0);
  const remaining = Math.max(0, goal - totalSaved);
  const pct = goal > 0 ? Math.min((totalSaved / goal) * 100, 100) : 0;

  const animSaved = totalSaved * animProgress;
  const animRemaining = Math.max(0, goal - animSaved);

  const chartData = [
    { name: "Saved", value: animSaved || 0.001 },
    { name: "Remaining", value: animRemaining || 0.001 },
  ];

  function addEntry() {
    const n = parseFloat(amountText);
    if (!n || n <= 0) return;
    setEntries((prev) => [
      {
        id: Date.now(),
        amount: n,
        description: descText.trim() || "",
        date: new Date().toISOString(),
      },
      ...prev,
    ]);
    setAmountText("");
    setDescText("");
    setAnimProgress(0.85);
    setTimeout(() => setAnimProgress(1), 50);
  }

  function deleteEntry(id) {
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  function saveGoal() {
    const n = parseFloat(goalInput);
    if (n && n > 0) setGoal(n);
    setEditingGoal(false);
    setGoalInput("");
  }

  if (!loaded) {
    return (
      <div style={{ background: C.bg, height: "100vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: C.textSecondary, fontFamily: "'DM Sans', sans-serif", fontSize: 15 }}>Loading...</div>
      </div>
    );
  }

  return (
    <>
      <link href={FONT_LINK} rel="stylesheet" />
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: ${C.bg}; }
        input::placeholder, textarea::placeholder { color: ${C.textMuted}; }
        input:focus, textarea:focus { outline: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
        @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes pulse { 0%,100% { transform: scale(1); } 50% { transform: scale(1.3); } }
        @keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
      `}</style>

      <div style={{
        fontFamily: "'DM Sans', sans-serif",
        background: `linear-gradient(170deg, ${C.bg} 0%, #101320 100%)`,
        minHeight: "100vh",
        color: C.textPrimary,
        position: "relative",
        maxWidth: 480,
        margin: "0 auto",
        overflow: "hidden",
      }}>
        {!chatOpen && (
          <div style={{ padding: "20px 20px 120px", animation: "fadeIn 0.4s ease" }}>

            {/* ── Header ── */}
            <div style={{ textAlign: "center", padding: "20px 0 8px", animation: "fadeSlideUp 0.5s ease" }}>
              <h1 style={{ fontSize: 26, fontWeight: 700, letterSpacing: "-0.5px" }}>
                SavingsGoal
                <span style={{
                  background: "linear-gradient(135deg, #60c5f7, #a78bfa)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }}>AI</span>
              </h1>

              {/* Editable target */}
              {!editingGoal ? (
                <button
                  onClick={() => { setEditingGoal(true); setGoalInput(goal.toString()); }}
                  style={{
                    background: "none", border: `1px dashed ${C.textMuted}`, borderRadius: 20,
                    padding: "5px 14px", color: C.textSecondary, fontSize: 13, cursor: "pointer",
                    marginTop: 6, fontFamily: "'DM Sans', sans-serif",
                    display: "inline-flex", alignItems: "center", gap: 6, transition: "border-color 0.2s",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = C.accentLight)}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = C.textMuted)}
                >
                  Target: {formatINR(goal)} <span style={{ fontSize: 11, opacity: 0.6 }}>✎</span>
                </button>
              ) : (
                <div style={{
                  display: "inline-flex", alignItems: "center", gap: 8, marginTop: 6,
                  background: C.inputBg, borderRadius: 20, padding: "4px 6px 4px 14px",
                  border: `1px solid ${C.accentLight}`,
                }}>
                  <span style={{ color: C.textSecondary, fontSize: 14, fontWeight: 600 }}>₹</span>
                  <input
                    autoFocus type="number" inputMode="numeric" value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && saveGoal()}
                    style={{
                      background: "transparent", border: "none", color: C.textPrimary,
                      fontSize: 14, fontFamily: "'JetBrains Mono', monospace", width: 120,
                    }}
                  />
                  <button onClick={saveGoal} style={{
                    background: C.saved, border: "none", borderRadius: 16, padding: "5px 12px",
                    color: "#0b0d14", fontSize: 12, fontWeight: 700, cursor: "pointer",
                    fontFamily: "'DM Sans', sans-serif",
                  }}>Set</button>
                  <button onClick={() => setEditingGoal(false)} style={{
                    background: "none", border: "none", color: C.textMuted,
                    fontSize: 16, cursor: "pointer", padding: "2px 6px",
                  }}>✕</button>
                </div>
              )}
            </div>

            {/* ── Donut Chart ── */}
            <div style={{ position: "relative", height: 260, margin: "12px 0", animation: "fadeSlideUp 0.6s ease 0.1s both" }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} cx="50%" cy="50%" innerRadius="62%" outerRadius="88%"
                    startAngle={90} endAngle={-270} paddingAngle={3} dataKey="value"
                    stroke="none" cornerRadius={6} animationBegin={0} animationDuration={900} animationEasing="ease-out">
                    <Cell fill={C.saved} />
                    <Cell fill={C.remaining} />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div style={{ position: "absolute", top: "50%", left: "50%", transform: "translate(-50%, -50%)", textAlign: "center" }}>
                <div style={{ fontSize: 22, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace", letterSpacing: "-0.5px" }}>
                  {formatINR(totalSaved)}
                </div>
                <div style={{ fontSize: 12, color: C.textSecondary, marginTop: 2 }}>{Math.round(pct)}% saved</div>
              </div>
            </div>

            {/* ── Stat Cards ── */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, animation: "fadeSlideUp 0.6s ease 0.2s both" }}>
              <StatCard icon="↑" iconColor={C.saved} label="Saved" value={formatINR(totalSaved)} />
              <StatCard icon="◎" iconColor="#f59e42" label="Remaining" value={formatINR(remaining)} />
              <StatCard icon="≡" iconColor="#60a5fa" label="Entries" value={entries.length.toString()} />
            </div>

            {/* ── Add Savings ── */}
            <div style={{
              marginTop: 24, background: C.card, border: `1px solid ${C.cardBorder}`,
              borderRadius: 18, padding: 20, animation: "fadeSlideUp 0.6s ease 0.3s both",
            }}>
              <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ color: C.saved }}>⊕</span> Add Savings
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{
                  flex: 1, display: "flex", alignItems: "center", gap: 8,
                  background: C.inputBg, borderRadius: 14, padding: "12px 16px", border: `1px solid ${C.cardBorder}`,
                }}>
                  <span style={{ color: C.textSecondary, fontWeight: 600, fontSize: 18 }}>₹</span>
                  <input type="number" inputMode="decimal" placeholder="Enter amount" value={amountText}
                    onChange={(e) => setAmountText(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && addEntry()}
                    style={{ flex: 1, background: "transparent", border: "none", color: C.textPrimary, fontSize: 17, fontFamily: "'DM Sans', sans-serif", width: "100%" }}
                  />
                </div>
                <button onClick={addEntry} disabled={!amountText} style={{
                  width: 48, height: 48, borderRadius: "50%", border: "none",
                  background: amountText ? `linear-gradient(135deg, ${C.saved}, #1aab80)` : C.remaining,
                  color: "#fff", fontSize: 22, cursor: amountText ? "pointer" : "default",
                  opacity: amountText ? 1 : 0.4, transition: "all 0.2s", flexShrink: 0,
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}>↑</button>
              </div>
              <textarea
                placeholder="What's this savings from? (e.g., Freelance project, Salary bonus…)"
                value={descText} onChange={(e) => setDescText(e.target.value)} rows={2}
                style={{
                  width: "100%", marginTop: 12, background: C.inputBg, border: `1px solid ${C.cardBorder}`,
                  borderRadius: 14, padding: "12px 16px", color: C.textPrimary, fontSize: 14,
                  fontFamily: "'DM Sans', sans-serif", resize: "none", lineHeight: 1.5,
                }}
              />
            </div>

            {/* ── Recent Entries ── */}
            {entries.length > 0 && (
              <div style={{
                marginTop: 24, background: C.card, border: `1px solid ${C.cardBorder}`,
                borderRadius: 18, padding: 20, animation: "fadeSlideUp 0.6s ease 0.4s both",
              }}>
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ color: "#60a5fa" }}>⏱</span> Recent Entries
                </div>
                {entries.slice(0, 8).map((entry, idx) => (
                  <div key={entry.id}>
                    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", padding: "10px 0", gap: 10 }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 14, fontWeight: 600, fontFamily: "'JetBrains Mono', monospace" }}>
                          {formatINR(entry.amount)}
                        </div>
                        {entry.description && (
                          <div style={{
                            fontSize: 12, color: C.textSecondary, marginTop: 4, lineHeight: 1.4,
                            overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box",
                            WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
                          }}>{entry.description}</div>
                        )}
                        <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4 }}>
                          {new Date(entry.date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 2 }}>
                        <span style={{ color: C.saved, fontSize: 15 }}>✓</span>
                        <button onClick={() => deleteEntry(entry.id)} style={{
                          background: "none", border: "none", color: C.textMuted,
                          cursor: "pointer", fontSize: 13, padding: 4,
                        }} title="Delete">✕</button>
                      </div>
                    </div>
                    {idx < Math.min(entries.length, 8) - 1 && <div style={{ height: 1, background: C.cardBorder }} />}
                  </div>
                ))}
                {entries.length > 8 && (
                  <div style={{ textAlign: "center", paddingTop: 10, fontSize: 12, color: C.textMuted }}>
                    + {entries.length - 8} more entries
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {chatOpen && <ChatPanel onClose={() => setChatOpen(false)} />}

        {!chatOpen && (
          <button onClick={() => setChatOpen(true)} style={{
            position: "fixed", bottom: 28, right: "max(20px, calc(50% - 220px))",
            width: 60, height: 60, borderRadius: "50%", border: "none",
            background: `linear-gradient(135deg, ${C.accent}, #7c3aed)`,
            color: "#fff", fontSize: 24, cursor: "pointer",
            boxShadow: "0 6px 24px rgba(108,92,231,0.45)",
            display: "flex", alignItems: "center", justifyContent: "center",
            zIndex: 50, transition: "transform 0.2s",
          }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.08)")}
            onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
          >✦</button>
        )}
      </div>
    </>
  );
}

// ─── Stat Card ──────────────────────────────────────────────
function StatCard({ icon, iconColor, label, value }) {
  return (
    <div style={{
      background: C.card, border: `1px solid ${C.cardBorder}`,
      borderRadius: 16, padding: "16px 8px", textAlign: "center",
    }}>
      <div style={{ fontSize: 20, color: iconColor, marginBottom: 8 }}>{icon}</div>
      <div style={{
        fontSize: 13, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace",
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
      }}>{value}</div>
      <div style={{ fontSize: 11, color: C.textSecondary, marginTop: 4 }}>{label}</div>
    </div>
  );
}

// ─── Chat Panel ─────────────────────────────────────────────
function ChatPanel({ onClose }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [chatLoaded, setChatLoaded] = useState(false);
  const scrollRef = useRef(null);

  const suggestions = [
    "How should I start saving?",
    "Best investment options in India?",
    "Monthly budget for 25L goal",
    "SIP vs Lump Sum?",
  ];

  // Load persisted chat history on mount
  useEffect(() => {
    (async () => {
      const saved = await loadStorage("savings-chat-history", []);
      if (saved.length) setMessages(saved);
      setChatLoaded(true);
    })();
  }, []);

  // Persist chat history on every change
  useEffect(() => {
    if (!chatLoaded) return;
    saveStorage("savings-chat-history", messages);
  }, [messages, chatLoaded]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  function clearHistory() {
    setMessages([]);
  }

  const sendMessage = useCallback(async (text) => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    setInput("");
    setError(null);

    const userMsg = { id: Date.now(), role: "user", content: trimmed, ts: new Date().toISOString() };
    const next = [...messages, userMsg];
    setMessages(next);
    setLoading(true);

    try {
      const apiMessages = [
        { role: "system", content: SYSTEM_PROMPT },
        ...next.map((m) => ({ role: m.role, content: m.content })),
      ];
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
        body: JSON.stringify({ model: "gpt-4o", messages: apiMessages, temperature: 0.7, max_tokens: 1024 }),
      });
      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(res.status === 401 ? "Invalid API key. Add your OpenAI key in the app code." : `API error (${res.status}): ${errBody}`);
      }
      const data = await res.json();
      const reply = data.choices?.[0]?.message?.content || "No response received.";
      setMessages((prev) => [...prev, { id: Date.now() + 1, role: "assistant", content: reply, ts: new Date().toISOString() }]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [messages, loading]);

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", animation: "slideUp 0.35s ease" }}>
      {/* Header */}
      <div style={{
        padding: "14px 20px", display: "flex", alignItems: "center", justifyContent: "space-between",
        borderBottom: `1px solid ${C.cardBorder}`, background: "rgba(8,9,14,0.95)", backdropFilter: "blur(12px)",
      }}>
        <div style={{ fontWeight: 700, fontSize: 17, display: "flex", alignItems: "center", gap: 8 }}>
          ✦ AI Advisor
          {messages.length > 0 && <span style={{ fontSize: 11, color: C.textMuted, fontWeight: 400 }}>{messages.length} msgs</span>}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {messages.length > 0 && (
            <button onClick={clearHistory} style={{
              background: C.inputBg, border: `1px solid ${C.cardBorder}`, color: C.textSecondary,
              borderRadius: 8, padding: "5px 10px", cursor: "pointer", fontSize: 11, fontFamily: "'DM Sans', sans-serif",
              transition: "color 0.15s",
            }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#ef4444")}
              onMouseLeave={(e) => (e.currentTarget.style.color = C.textSecondary)}
            >Clear</button>
          )}
          <button onClick={onClose} style={{
            background: C.inputBg, border: "none", color: C.textSecondary,
            width: 32, height: 32, borderRadius: "50%", cursor: "pointer", fontSize: 14,
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>✕</button>
        </div>
      </div>

      {/* Messages area */}
      <div ref={scrollRef} style={{ flex: 1, overflowY: "auto", padding: "16px 16px 8px" }}>
        {!chatLoaded && <div style={{ textAlign: "center", padding: 40, color: C.textMuted, fontSize: 14 }}>Loading chat history...</div>}

        {chatLoaded && messages.length === 0 && (
          <div style={{ textAlign: "center", padding: "40px 12px 20px", animation: "fadeSlideUp 0.5s ease" }}>
            <div style={{
              fontSize: 40, marginBottom: 16,
              background: "linear-gradient(135deg, #60c5f7, #a78bfa)",
              WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", display: "inline-block",
            }}>✦</div>
            <div style={{ fontWeight: 700, fontSize: 18, marginBottom: 6 }}>Your AI Financial Advisor</div>
            <div style={{ fontSize: 13, color: C.textSecondary, lineHeight: 1.5, marginBottom: 24 }}>
              Ask me anything about savings strategies,<br/>investments, or budgeting tips.
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {suggestions.map((s) => (
                <button key={s} onClick={() => sendMessage(s)} style={{
                  background: C.card, border: `1px solid ${C.cardBorder}`, borderRadius: 12,
                  padding: "12px 16px", color: C.textPrimary, fontSize: 13, cursor: "pointer",
                  textAlign: "left", display: "flex", alignItems: "center", justifyContent: "space-between",
                  fontFamily: "'DM Sans', sans-serif", transition: "background 0.15s",
                }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = C.inputBg)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = C.card)}
                >
                  <span style={{ opacity: 0.8 }}>{s}</span>
                  <span style={{ color: C.textMuted, fontSize: 11 }}>↗</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {chatLoaded && messages.map((msg, idx) => {
          const showDate = idx === 0 || (msg.ts && messages[idx - 1].ts &&
            new Date(msg.ts).toDateString() !== new Date(messages[idx - 1].ts).toDateString());
          return (
            <div key={msg.id}>
              {showDate && msg.ts && (
                <div style={{ textAlign: "center", fontSize: 11, color: C.textMuted, margin: "16px 0 10px" }}>
                  {new Date(msg.ts).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}
                </div>
              )}
              <div style={{
                display: "flex", justifyContent: msg.role === "user" ? "flex-end" : "flex-start",
                marginBottom: 14, gap: 8, alignItems: "flex-start", animation: "fadeSlideUp 0.3s ease",
              }}>
                {msg.role === "assistant" && (
                  <div style={{
                    width: 28, height: 28, borderRadius: "50%",
                    background: `linear-gradient(135deg, ${C.accent}, #7c3aed)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 12, flexShrink: 0, marginTop: 2,
                  }}>✦</div>
                )}
                <div>
                  <div style={{
                    maxWidth: 280, padding: "12px 16px", borderRadius: 18, fontSize: 14, lineHeight: 1.55,
                    background: msg.role === "user" ? C.userBubble : C.aiBubble,
                    whiteSpace: "pre-wrap", wordBreak: "break-word",
                  }}>{msg.content}</div>
                  {msg.ts && (
                    <div style={{
                      fontSize: 10, color: C.textMuted, marginTop: 3,
                      textAlign: msg.role === "user" ? "right" : "left",
                      paddingLeft: msg.role === "user" ? 0 : 4,
                      paddingRight: msg.role === "user" ? 4 : 0,
                    }}>
                      {new Date(msg.ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {loading && (
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 14 }}>
            <div style={{
              width: 28, height: 28, borderRadius: "50%",
              background: `linear-gradient(135deg, ${C.accent}, #7c3aed)`,
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, flexShrink: 0,
            }}>✦</div>
            <div style={{ display: "flex", gap: 5, padding: "14px 20px", background: C.aiBubble, borderRadius: 18 }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{
                  width: 8, height: 8, borderRadius: "50%", background: C.textSecondary,
                  animation: `pulse 0.9s ease-in-out ${i * 0.15}s infinite`,
                }} />
              ))}
            </div>
          </div>
        )}

        {error && (
          <div style={{
            background: C.danger, border: "1px solid rgba(239,68,68,0.3)", borderRadius: 12,
            padding: 14, display: "flex", gap: 10, alignItems: "flex-start", marginBottom: 14,
            fontSize: 12, color: "rgba(255,255,255,0.8)",
          }}>
            <span style={{ color: "#fbbf24", fontSize: 16 }}>⚠</span>
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Input bar */}
      <div style={{
        padding: "12px 16px", borderTop: `1px solid ${C.cardBorder}`,
        background: "rgba(8,9,14,0.95)", display: "flex", gap: 12, alignItems: "flex-end",
      }}>
        <textarea value={input} onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(input); } }}
          placeholder="Ask about savings..." rows={1}
          style={{
            flex: 1, background: C.inputBg, border: `1px solid ${C.cardBorder}`, borderRadius: 22,
            padding: "12px 18px", color: C.textPrimary, fontSize: 15, fontFamily: "'DM Sans', sans-serif",
            resize: "none", outline: "none", maxHeight: 100,
          }}
        />
        <button onClick={() => sendMessage(input)} disabled={!input.trim() || loading} style={{
          width: 42, height: 42, borderRadius: "50%", border: "none",
          background: input.trim() && !loading ? "linear-gradient(135deg, #60c5f7, #a78bfa)" : C.remaining,
          color: "#fff", fontSize: 18, cursor: input.trim() && !loading ? "pointer" : "default",
          opacity: input.trim() && !loading ? 1 : 0.35, transition: "all 0.2s", flexShrink: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
        }}>↑</button>
      </div>
    </div>
  );
}
