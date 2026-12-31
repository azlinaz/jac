import { useState, useRef, useEffect } from "react";
import { sendAgentMessage } from "../../services/agentService";

const styles = {
  page: { padding: "24px 32px", fontFamily: "'Trebuchet MS', 'Segoe UI', sans-serif", background: "var(--student-canvas)", height: "calc(100vh - 68px)", minHeight: 420, boxSizing: "border-box", display: "flex", flexDirection: "column" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, margin: "0 auto 16px", width: "100%", maxWidth: 1100 },
  title: { fontSize: 24, fontWeight: 850, margin: 0, color: "var(--student-ink)" },
  subtitle: { fontSize: 16, color: "var(--student-muted)", margin: "4px 0 0" },

  chatCard: { background: "var(--student-surface)", borderRadius: 12, border: "1px solid var(--student-border)", boxShadow: "0 5px 14px rgba(38,63,87,0.09)", flex: 1, display: "flex", flexDirection: "column", maxWidth: 1100, minHeight: 0, margin: "0 auto", width: "100%", overflow: "hidden" },
  messageList: { flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: 14, minHeight: 0 },

  bubbleRow: (isUser) => ({ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }),
  bubble: (isUser) => ({
    maxWidth: "78%", padding: "12px 16px", borderRadius: 14,
    fontSize: 14, lineHeight: 1.6,
    background: isUser ? "var(--student-primary)" : "var(--student-surface)",
    color: isUser ? "white" : "var(--student-ink)",
    borderBottomRightRadius: isUser ? 4 : 14,
    borderBottomLeftRadius: isUser ? 14 : 4,
  }),

  welcomeBlock: { textAlign: "center", padding: "32px 20px", color: "var(--student-muted)" },
  welcomeIcon: { fontSize: 28, marginBottom: 8 },
  welcomeTitle: { fontSize: 16, fontWeight: 700, color: "var(--student-ink)", margin: "0 0 6px" },
  welcomeSub: { fontSize: 13, margin: 0 },

  shortcutGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 20px 14px" },
  shortcutBtn: {
    padding: "9px 11px", borderRadius: 8, border: "1px solid var(--student-border)", background: "var(--student-surface)",
    fontSize: 12, fontWeight: 600, color: "var(--student-ink)", cursor: "pointer", textAlign: "left",
  },
  actionRow: { display: "flex", gap: 8, padding: "0 20px 12px", flexWrap: "wrap" },
  actionBtn: {
    padding: "7px 10px", borderRadius: 8, border: "1px solid var(--student-border)", background: "var(--student-blue)",
    color: "var(--student-ink)", fontSize: 12, fontWeight: 700, cursor: "pointer",
  },

  inputRow: { display: "flex", gap: 8, padding: 12, borderTop: "1px solid var(--student-border)" },
  input: { flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 8, border: "1px solid var(--student-border)", fontSize: 13, fontFamily: "inherit", color: "var(--student-ink)" },
  sendBtn: { padding: "10px 15px", borderRadius: 8, border: "none", background: "var(--student-primary)", color: "#ffffff", fontSize: 13, fontWeight: 700, cursor: "pointer" },

  typingDots: { fontSize: 13, color: "#999", fontStyle: "italic" },
  panelHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "12px 14px", borderBottom: "1px solid var(--student-border)", background: "var(--student-surface)" },
  panelTitle: { margin: 0, color: "var(--student-ink)", fontSize: 14, fontWeight: 800 },
  panelSubtitle: { margin: "2px 0 0", color: "var(--student-muted)", fontSize: 11 },
  panelActions: { display: "flex", alignItems: "center", gap: 6 },
  panelAction: { display: "grid", placeItems: "center", width: 32, height: 32, border: "1px solid var(--student-border)", borderRadius: 7, background: "var(--student-surface)", color: "var(--student-ink)", fontSize: 16, cursor: "pointer" },
  launcher: { position: "fixed", right: 22, bottom: 22, zIndex: 30, display: "flex", alignItems: "center", gap: 10, padding: "12px 17px", border: 0, borderRadius: 999, background: "var(--student-primary)", color: "#fff", boxShadow: "0 8px 26px rgba(23,58,96,.28)", fontSize: 14, fontWeight: 750, cursor: "pointer" },
  widget: { position: "fixed", right: 22, bottom: 22, zIndex: 30, display: "flex", flexDirection: "column", width: "min(390px, calc(100vw - 28px))", height: "min(620px, calc(100dvh - 90px))", minHeight: 360, overflow: "hidden", border: "1px solid var(--student-border)", borderRadius: 14, background: "var(--student-canvas)", boxShadow: "0 12px 40px rgba(23,58,96,.24)" },
  expandedWidget: { position: "static", width: "100%", height: "100%", minHeight: 0, maxWidth: "none", border: 0, borderRadius: 0, boxShadow: "none", background: "transparent" },
};

const shortcuts = [
  "What career suits my current skills?",
  "How ready am I for a software engineering role?",
  "What should I learn first?",
  "How can I improve my resume?",
];

const quickActions = [
  { label: "📄 View resume feedback", page: "resume" },
  { label: "💼 Browse jobs", page: "jobs" },
  { label: "🧩 Take a simulation", page: "simulation" },
  { label: "📊 View my portfolio", page: "portfolio" },
];

function AICareerAdvisor({ student, activeJobId, onNavigate, expanded = false }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  const send = async (text) => {
    const userMessage = text.trim();
    if (!userMessage || loading) return;

    const newMessages = [...messages, { role: "user", content: userMessage }];
    setMessages(newMessages);
    setInput("");
    setLoading(true);

    try {
      const history = newMessages.map((m) => ({ role: m.role, content: m.content }));
      const { reply } = await sendAgentMessage(student.student_id, userMessage, history, activeJobId);
      setMessages((prev) => [...prev, { role: "model", content: reply }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "model", content: `⚠️ ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  const navigateFromAdvisor = (page) => {
    setIsOpen(true);
    onNavigate?.(page);
  };

  if (!expanded && !isOpen) {
    return (
      <>
        <style>{`
          .advisor-launcher:hover { filter: brightness(.96); transform: translateY(-2px); }
          @media (max-width: 520px) { .advisor-launcher { right: 14px !important; bottom: 14px !important; } }
        `}</style>
        <button type="button" className="advisor-launcher" style={styles.launcher} onClick={() => setIsOpen(true)} aria-label="Open AI Career Advisor chat">
          <span aria-hidden="true">✦</span> AI Advisor
        </button>
      </>
    );
  }

  return (
    <section
      className={expanded ? "advisor-full-view" : "advisor-chat-widget"}
      style={expanded
        ? { ...styles.page, flex: 1, minHeight: 0 }
        : styles.widget}
      aria-label="AI Career Advisor"
    >
      <style>{`
        .advisor-full-view { min-height: 0 !important; }
        .advisor-chat-widget .advisor-message-list { padding: 14px !important; }
        .advisor-chat-widget .advisor-bubble { max-width: 88% !important; font-size: 13px !important; padding: 9px 12px !important; }
        .advisor-chat-widget .advisor-action-row { padding: 0 14px 10px !important; }
        .advisor-chat-widget .advisor-shortcut-grid { padding: 0 14px 12px !important; }
        .advisor-chat-widget .advisor-shortcut-button { font-size: 11px !important; padding: 8px !important; }
        .advisor-chat-widget .advisor-input-row { padding: 10px !important; }
        @media (max-width: 600px) {
          .advisor-full-view { padding: 18px 14px !important; height: calc(100dvh - 60px) !important; }
          .advisor-full-view .advisor-shortcut-grid { grid-template-columns: 1fr !important; }
          .advisor-chat-widget { right: 14px !important; bottom: 14px !important; width: calc(100vw - 28px) !important; height: min(620px, calc(100dvh - 84px)) !important; }
        }
      `}</style>
      {!expanded && (
        <div style={styles.panelHeader}>
          <div>
            <p style={styles.panelTitle}>AI Career Advisor</p>
            <p style={styles.panelSubtitle}>Here to help with your next step</p>
          </div>
          <div style={styles.panelActions}>
            <button type="button" style={styles.panelAction} onClick={() => onNavigate?.("advisor")} aria-label="Open advisor in full view" title="Open full view">↗</button>
            <button type="button" style={styles.panelAction} onClick={() => setIsOpen(false)} aria-label="Close advisor chat" title="Close">×</button>
          </div>
        </div>
      )}
      <div style={expanded ? styles.header : { display: "none" }}>
        <div>
          <h1 style={styles.title}>AI Career Advisor</h1>
          <p style={styles.subtitle}>Ask anything about your readiness, skills, or job matches — answers are grounded in your real data.</p>
        </div>
        <button type="button" style={styles.panelAction} onClick={() => onNavigate?.("dashboard")} aria-label="Return to your pages" title="Return to your pages">↙</button>
      </div>

      <div style={expanded ? styles.chatCard : { ...styles.chatCard, maxWidth: "none", border: 0, borderRadius: 0, boxShadow: "none" }}>
        <div className="advisor-message-list" style={styles.messageList} ref={scrollRef}>
          {messages.length === 0 && (
            <div style={styles.welcomeBlock}>
              <div style={styles.welcomeIcon}>✦</div>
              <p style={styles.welcomeTitle}>Hi {student.fullname.split(" ")[0]}, I'm your career advisor.</p>
              <p style={styles.welcomeSub}>Ask me anything, or try a shortcut below.</p>
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} style={styles.bubbleRow(m.role === "user")}>
              <div className="advisor-bubble" style={styles.bubble(m.role === "user")}>{m.content}</div>
            </div>
          ))}
          {loading && (
            <div style={styles.bubbleRow(false)}>
              <div style={styles.bubble(false)}>
                <span style={styles.typingDots}>Thinking...</span>
              </div>
            </div>
          )}
        </div>

        <div className="advisor-action-row" style={styles.actionRow}>
          {quickActions.map((a) => (
            <button key={a.page} style={styles.actionBtn} onClick={() => navigateFromAdvisor(a.page)}>{a.label}</button>
          ))}
        </div>

        {messages.length === 0 && (
          <div className="advisor-shortcut-grid" style={styles.shortcutGrid}>
            {shortcuts.map((s) => (
              <button className="advisor-shortcut-button" key={s} style={styles.shortcutBtn} onClick={() => send(s)}>{s}</button>
            ))}
          </div>
        )}

        <div className="advisor-input-row" style={styles.inputRow}>
          <input
            style={styles.input}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send(input)}
            placeholder="Ask about your readiness, skills, or next steps..."
            disabled={loading}
          />
          <button style={styles.sendBtn} onClick={() => send(input)} disabled={loading || !input.trim()}>
            Send
          </button>
        </div>
      </div>
    </section>
  );
}

export default AICareerAdvisor;