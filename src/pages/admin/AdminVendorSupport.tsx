import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { CheckCheck, MessageCircle, RefreshCw, Send } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { api, type AdminVendorSupportThread, type VendorSupportConversationSummary } from "../../api/client";

function formatTime(value: string) {
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AdminVendorSupport() {
  const [params, setParams] = useSearchParams();
  const requestedId = Number(params.get("conversation")) || null;
  const [conversations, setConversations] = useState<VendorSupportConversationSummary[]>([]);
  const [thread, setThread] = useState<AdminVendorSupportThread | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  const loadConversations = useCallback(async (initial = false) => {
    if (initial) setLoadingList(true);
    try {
      const rows = await api.adminVendorSupportConversations();
      setConversations(rows);
      setError("");
    } catch (loadError) {
      if (initial) setError(loadError instanceof Error ? loadError.message : "Could not load vendor conversations.");
    } finally {
      if (initial) setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations(true);
    const timer = window.setInterval(() => void loadConversations(), 7000);
    return () => window.clearInterval(timer);
  }, [loadConversations]);

  useEffect(() => {
    if (requestedId && conversations.some((item) => item.id === requestedId)) return;
    if (!requestedId && conversations.length) {
      const next = new URLSearchParams(params);
      next.set("conversation", String(conversations[0].id));
      setParams(next, { replace: true });
    }
  }, [conversations, params, requestedId, setParams]);

  useEffect(() => {
    if (!requestedId) {
      setThread(null);
      return;
    }
    let active = true;
    const load = async (initial: boolean) => {
      if (initial) setLoadingThread(true);
      try {
        const next = await api.adminVendorSupportThread(requestedId);
        if (active) {
          setThread(next);
          setError("");
          void loadConversations();
        }
      } catch (loadError) {
        if (active && initial) setError(loadError instanceof Error ? loadError.message : "Could not load this conversation.");
      } finally {
        if (active && initial) setLoadingThread(false);
      }
    };
    void load(true);
    const timer = window.setInterval(() => void load(false), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [requestedId, loadConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [thread?.messages.length]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return conversations;
    return conversations.filter((item) =>
      `${item.vendorName} ${item.businessName} ${item.email} ${item.lastMessage}`.toLowerCase().includes(query),
    );
  }, [conversations, search]);

  const selected = conversations.find((item) => item.id === requestedId) || thread?.conversation;

  async function sendReply(event: FormEvent) {
    event.preventDefault();
    const body = draft.trim();
    if (!requestedId || !body || sending) return;
    setSending(true);
    setError("");
    try {
      const message = await api.adminVendorSupportSend(requestedId, body);
      setThread((current) => current ? { ...current, conversation: { ...current.conversation, status: "open" }, messages: [...current.messages, message] } : current);
      setDraft("");
      await loadConversations();
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "Reply could not be sent.");
    } finally {
      setSending(false);
    }
  }

  async function toggleStatus() {
    if (!selected) return;
    const status = selected.status === "open" ? "resolved" : "open";
    try {
      await api.adminVendorSupportStatus(selected.id, status);
      setThread((current) => current ? { ...current, conversation: { ...current.conversation, status } } : current);
      setConversations((current) => current.map((item) => item.id === selected.id ? { ...item, status } : item));
    } catch (statusError) {
      setError(statusError instanceof Error ? statusError.message : "Conversation status could not be updated.");
    }
  }

  function selectConversation(id: number) {
    const next = new URLSearchParams(params);
    next.set("conversation", String(id));
    setParams(next);
  }

  return (
    <section className="vd-settings support-chat-page admin-vendor-support-page">
      <header className="support-chat-heading">
        <div className="support-chat-heading-icon"><MessageCircle size={22} /></div>
        <div>
          <p className="support-chat-kicker">Marketplace care</p>
          <h1>Vendor Support Chat</h1>
          <p>Reply to vendors and keep each conversation in one saved place.</p>
        </div>
        <button className="vd-icon-btn" type="button" aria-label="Refresh conversations" onClick={() => void loadConversations(true)} disabled={loadingList}>
          <RefreshCw size={17} />
        </button>
      </header>

      <div className="admin-support-chat-layout">
        <aside className="admin-support-chat-list" aria-label="Vendor conversations">
          <div className="admin-support-chat-list-head">
            <strong>Conversations</strong>
            <span>{conversations.length}</span>
          </div>
          <input className="admin-support-chat-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search vendors" aria-label="Search vendors" />
          <div className="admin-support-chat-items">
            {loadingList && <p className="support-chat-empty compact">Loading conversations…</p>}
            {!loadingList && filtered.length === 0 && <p className="support-chat-empty compact">No vendor conversations yet.</p>}
            {filtered.map((item) => (
              <button key={item.id} type="button" className={`admin-support-chat-item${item.id === requestedId ? " active" : ""}`} onClick={() => selectConversation(item.id)}>
                <span className="admin-support-chat-avatar">{item.vendorName.charAt(0).toUpperCase()}</span>
                <span className="admin-support-chat-item-copy">
                  <span className="admin-support-chat-item-title"><strong>{item.businessName}</strong><time>{formatTime(item.updatedAt)}</time></span>
                  <span className="admin-support-chat-item-vendor">{item.vendorName}</span>
                  <span className="admin-support-chat-item-preview">{item.lastMessage}</span>
                </span>
                {item.unreadCount > 0 && <span className="admin-support-chat-unread" aria-label={`${item.unreadCount} unread messages`}>{item.unreadCount}</span>}
              </button>
            ))}
          </div>
        </aside>

        <div className="support-chat-panel admin-support-chat-panel">
          {selected ? <>
            <div className="support-chat-panel-top">
              <div>
                <strong>{selected.businessName}</strong>
                <span>{selected.vendorName}{selected.email ? ` · ${selected.email}` : ""}</span>
              </div>
              <div className="admin-support-chat-actions">
                <span className={`support-chat-status ${selected.status}`}>{selected.status === "resolved" ? "Resolved" : "Open"}</span>
                <button type="button" className="support-chat-resolve-btn" onClick={() => void toggleStatus()}>
                  <CheckCheck size={15} /> {selected.status === "open" ? "Resolve" : "Reopen"}
                </button>
              </div>
            </div>
            <div className="support-chat-messages" aria-live="polite" aria-label="Vendor conversation messages">
              {loadingThread ? <p className="support-chat-empty">Loading conversation…</p> : thread?.messages.map((message) => (
                <article key={message.id} className={`support-chat-message ${message.senderRole === "admin" ? "outgoing" : "incoming"}`}>
                  <div className="support-chat-message-meta">
                    <strong>{message.senderRole === "admin" ? "You · Admin" : selected.vendorName}</strong>
                    <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
                  </div>
                  <p>{message.body}</p>
                </article>
              ))}
              {thread?.messages.length === 0 && !loadingThread && <p className="support-chat-empty">This vendor hasn’t sent a message yet.</p>}
              <div ref={endRef} />
            </div>
            {error && <p className="support-chat-error" role="alert">{error}</p>}
            <form className="support-chat-composer" onSubmit={sendReply}>
              <label className="sr-only" htmlFor="admin-vendor-support-reply">Write a reply</label>
              <textarea id="admin-vendor-support-reply" value={draft} onChange={(event) => setDraft(event.target.value.slice(0, 2000))} placeholder="Reply to this vendor…" maxLength={2000} rows={2} required />
              <div className="support-chat-composer-footer">
                <span>{draft.length}/2000 · Replies are saved</span>
                <button className="auth-btn" type="submit" disabled={!draft.trim() || sending || loadingThread}><Send size={15} /> {sending ? "Sending…" : "Send reply"}</button>
              </div>
            </form>
          </> : (
            <div className="support-chat-empty admin-support-chat-no-selection">
              <MessageCircle size={30} />
              <strong>Select a conversation</strong>
              <span>Vendor messages will appear here for your team to answer.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
