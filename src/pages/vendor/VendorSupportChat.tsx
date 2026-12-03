import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Headphones, RefreshCw, Send } from "lucide-react";
import { api, type VendorSupportThread } from "../../api/client";

function formatTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function VendorSupportChat() {
  const [thread, setThread] = useState<VendorSupportThread>({ conversation: null, messages: [] });
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const loadThread = useCallback(async (initial = false) => {
    if (initial) setLoading(true);
    try {
      const next = await api.vendorSupportThread();
      setThread(next);
      setError("");
    } catch (loadError) {
      if (initial) setError(loadError instanceof Error ? loadError.message : "Could not load your support chat.");
    } finally {
      if (initial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadThread(true);
    const timer = window.setInterval(() => void loadThread(), 5000);
    return () => window.clearInterval(timer);
  }, [loadThread]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread.messages.length]);

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    try {
      setThread(await api.vendorSupportSend(body));
      setDraft("");
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Your message could not be sent.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="vd-settings support-chat-page">
      <header className="support-chat-heading">
        <div className="support-chat-heading-icon"><Headphones size={22} /></div>
        <div>
          <p className="support-chat-kicker">Vendor support</p>
          <h1>Chat with GoogleDoko support</h1>
          <p>Ask a question and our team will reply here. Your conversation is saved to your account.</p>
        </div>
        <button className="vd-icon-btn" type="button" aria-label="Refresh conversation" onClick={() => void loadThread(true)} disabled={loading}>
          <RefreshCw size={17} />
        </button>
      </header>

      <div className="support-chat-panel">
        <div className="support-chat-panel-top">
          <div>
            <strong>Support conversation</strong>
            <span>Usually replies within one business day</span>
          </div>
          <span className={`support-chat-status ${thread.conversation?.status || "new"}`}>
            {thread.conversation?.status === "resolved" ? "Resolved" : thread.conversation ? "Open" : "New conversation"}
          </span>
        </div>

        <div className="support-chat-messages" aria-live="polite" aria-label="Conversation messages">
          {loading ? (
            <p className="support-chat-empty">Loading your conversation…</p>
          ) : thread.messages.length === 0 ? (
            <div className="support-chat-empty">
              <Headphones size={27} />
              <strong>How can we help?</strong>
              <span>Send a message to start a conversation with the admin team.</span>
            </div>
          ) : thread.messages.map((message) => (
            <article key={message.id} className={`support-chat-message ${message.senderRole === "vendor" ? "outgoing" : "incoming"}`}>
              <div className="support-chat-message-meta">
                <strong>{message.senderRole === "vendor" ? "You" : "GoogleDoko support"}</strong>
                <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
              </div>
              <p>{message.body}</p>
            </article>
          ))}
          <div ref={endRef} />
        </div>

        {error && <p className="support-chat-error" role="alert">{error}</p>}
        <form className="support-chat-composer" onSubmit={sendMessage}>
          <label className="sr-only" htmlFor="vendor-support-message">Write a message</label>
          <textarea
            id="vendor-support-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, 2000))}
            placeholder="Write your message…"
            maxLength={2000}
            rows={2}
            required
          />
          <div className="support-chat-composer-footer">
            <span>{draft.length}/2000 · Saved conversation</span>
            <button className="auth-btn" type="submit" disabled={!draft.trim() || sending}>
              <Send size={15} /> {sending ? "Sending…" : "Send message"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
