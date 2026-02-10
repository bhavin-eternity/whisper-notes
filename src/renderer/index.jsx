
import React from "react";
import { createRoot } from "react-dom/client";

const BREAKPOINT_SMALL = 768;
const BREAKPOINT_MEDIUM = 1200;
const VIRTUAL_ROW_ESTIMATE = 116;
const VIRTUAL_GAP = 12;
const VIRTUAL_OVERSCAN = 560;

function parseApiResult(result) {
  if (!result || typeof result !== "object") {
    return { ok: false, error: { message: "Invalid API response." } };
  }
  return result;
}

function asMessageContent(content) {
  if (typeof content === "string") {
    return content;
  }
  if (content && typeof content === "object" && typeof content.text === "string") {
    return content.text;
  }
  try {
    return JSON.stringify(content, null, 2);
  } catch {
    return String(content);
  }
}

function getDateRangeForFilter(filter) {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  if (filter === "today") {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return { from: start.getTime(), to: now };
  }
  if (filter === "week") {
    return { from: now - (7 * dayMs), to: now };
  }
  if (filter === "month") {
    return { from: now - (30 * dayMs), to: now };
  }
  return null;
}

function toLocalDateTimeInputValue(timestamp) {
  const date = new Date(timestamp);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatChatTime(timestamp) {
  if (!timestamp) {
    return "";
  }
  return new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function highlightText(text, term) {
  if (!term || typeof text !== "string") {
    return text;
  }

  const source = text;
  const needle = term.toLowerCase();
  const parts = [];
  let cursor = 0;
  let key = 0;

  while (cursor < source.length) {
    const found = source.toLowerCase().indexOf(needle, cursor);
    if (found === -1) {
      parts.push(source.slice(cursor));
      break;
    }
    if (found > cursor) {
      parts.push(source.slice(cursor, found));
    }
    parts.push(<mark key={`mark-${key++}`}>{source.slice(found, found + needle.length)}</mark>);
    cursor = found + needle.length;
  }

  return <>{parts}</>;
}

function getViewportMode(width) {
  if (width <= BREAKPOINT_SMALL) {
    return "small";
  }
  if (width <= BREAKPOINT_MEDIUM) {
    return "medium";
  }
  return "large";
}

function AppLogo({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="logoStroke" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.94" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.58" />
        </linearGradient>
      </defs>
      <path d="M17 8h26l8 8v36a4 4 0 0 1-4 4H17a4 4 0 0 1-4-4V12a4 4 0 0 1 4-4z" fill="none" stroke="url(#logoStroke)" strokeWidth="3.5" />
      <path d="M43 8v8h8" fill="none" stroke="url(#logoStroke)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M22 28h20M22 36h20M22 44h13" fill="none" stroke="url(#logoStroke)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M42 39l3.8 3.8L53 35.5" fill="none" stroke="url(#logoStroke)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 2.5v3M12 18.5v3M21.5 12h-3M5.5 12h-3M18.7 5.3l-2.2 2.2M7.5 16.5l-2.2 2.2M18.7 18.7l-2.2-2.2M7.5 7.5 5.3 5.3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon({ className = "" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M15.6 3.2a8.8 8.8 0 1 0 5.2 15.5A8.5 8.5 0 0 1 15.6 3.2z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const MessageBody = React.memo(function MessageBody({ message, activeHighlightTerm }) {
  const [isImageLoaded, setIsImageLoaded] = React.useState(false);

  React.useEffect(() => {
    setIsImageLoaded(false);
  }, [message.id]);

  if (message.type === "image" && message.content?.dataUrl) {
    return (
      <div className="image-bubble">
        {!isImageLoaded ? <div className="image-skeleton" aria-hidden="true" /> : null}
        <img
          src={message.content.dataUrl}
          alt={message.content.name || "attachment"}
          loading="lazy"
          decoding="async"
          onLoad={() => setIsImageLoaded(true)}
          style={{ opacity: isImageLoaded ? 1 : 0 }}
        />
        <span>{message.content.name || "image"}</span>
      </div>
    );
  }

  if (message.type === "file") {
    return (
      <div className="file-bubble">
        <strong>{message.content?.name || "file"}</strong>
        <span>{message.content?.mime || "document"}</span>
      </div>
    );
  }

  return highlightText(asMessageContent(message.content), activeHighlightTerm);
});

function VirtualMessageRow({ message, isFocused, hasReminder, activeHighlightTerm, onReminder, onHeight, onRef }) {
  const rowRef = React.useRef(null);

  React.useLayoutEffect(() => {
    const node = rowRef.current;
    if (!node) {
      return undefined;
    }

    const updateHeight = () => onHeight(message.id, node.getBoundingClientRect().height);
    updateHeight();

    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(updateHeight);
    observer.observe(node);
    return () => observer.disconnect();
  }, [message.id, onHeight]);

  const bubbleMode = message.type === "reminder" ? "reminder" : "user";

  return (
    <article
      ref={(node) => {
        rowRef.current = node;
        onRef(message.id, node);
      }}
      className={`bubble bubble-${bubbleMode} bubble-${message.type} ${isFocused ? "pulse" : ""}`}
    >
      <div className="bubble-content">
        <MessageBody message={message} activeHighlightTerm={activeHighlightTerm} />
      </div>
      <div className="bubble-meta">
        <button type="button" className="bubble-action" onClick={() => onReminder(message.id)}>
          Remind
        </button>
        {hasReminder ? <span className="reminder-tag">Reminder On</span> : null}
      </div>
    </article>
  );
}

function App() {
  const [chats, setChats] = React.useState([]);
  const [activeChatId, setActiveChatId] = React.useState(null);
  const [messages, setMessages] = React.useState([]);
  const [draft, setDraft] = React.useState("");
  const [chatQuery, setChatQuery] = React.useState("");
  const [searchQuery, setSearchQuery] = React.useState("");
  const [searchFilter, setSearchFilter] = React.useState("all");
  const [searchResults, setSearchResults] = React.useState([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [activeHighlightTerm, setActiveHighlightTerm] = React.useState("");
  const [viewKey, setViewKey] = React.useState(0);
  const [error, setError] = React.useState("");
  const [notice, setNotice] = React.useState("");
  const [theme, setTheme] = React.useState("light");
  const [isLoadingChats, setIsLoadingChats] = React.useState(false);
  const [isSending, setIsSending] = React.useState(false);
  const [sendBounce, setSendBounce] = React.useState(false);
  const [pendingFocusMessageId, setPendingFocusMessageId] = React.useState(null);
  const [focusedMessageId, setFocusedMessageId] = React.useState(null);
  const [isFullscreen, setIsFullscreen] = React.useState(false);
  const [viewportMode, setViewportMode] = React.useState(getViewportMode(window.innerWidth));
  const [sidebarOpen, setSidebarOpen] = React.useState(window.innerWidth > BREAKPOINT_SMALL);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [virtualScrollTop, setVirtualScrollTop] = React.useState(0);
  const [virtualViewportHeight, setVirtualViewportHeight] = React.useState(0);
  const [messageHeights, setMessageHeights] = React.useState(new Map());
  const [reminderDraft, setReminderDraft] = React.useState({
    open: false,
    messageId: null,
    time: toLocalDateTimeInputValue(Date.now() + 60 * 60 * 1000),
  });
  const [isEditingTitle, setIsEditingTitle] = React.useState(false);
  const [titleDraft, setTitleDraft] = React.useState("");
  const [reminderMessageIds, setReminderMessageIds] = React.useState(new Set());
  const [deleteConfirmOpen, setDeleteConfirmOpen] = React.useState(false);

  const textareaRef = React.useRef(null);
  const messageListRef = React.useRef(null);
  const messageRefs = React.useRef(new Map());
  const pulseTimerRef = React.useRef(null);
  const noticeTimerRef = React.useRef(null);
  const prevMessageCountRef = React.useRef(0);
  const shouldStickBottomRef = React.useRef(true);
  const needsBottomAlignRef = React.useRef(false);

  const hasApi = typeof window.api === "object";

  const loadChats = React.useCallback(async () => {
    if (!hasApi) {
      setError("window.api bridge is missing.");
      return [];
    }
    setIsLoadingChats(true);
    const result = parseApiResult(await window.api.getChats());
    setIsLoadingChats(false);

    if (!result.ok) {
      setError(result.error?.message ?? "Failed to load chats.");
      return [];
    }

    const nextChats = Array.isArray(result.data) ? result.data : [];
    setChats(nextChats);
    if (nextChats.length > 0 && !activeChatId) {
      setActiveChatId(nextChats[0].id);
    }
    return nextChats;
  }, [activeChatId, hasApi]);

  const loadMessages = React.useCallback(async (chatId) => {
    if (!chatId || !hasApi) {
      return;
    }
    const result = parseApiResult(await window.api.getMessages(chatId));
    if (!result.ok) {
      setError(result.error?.message ?? "Failed to load messages.");
      return;
    }
    setMessages(Array.isArray(result.data) ? result.data : []);
    needsBottomAlignRef.current = true;
  }, [hasApi]);

  const loadReminders = React.useCallback(async (chatId) => {
    if (!chatId || !hasApi || typeof window.api.getReminders !== "function") {
      setReminderMessageIds(new Set());
      return;
    }
    const result = parseApiResult(await window.api.getReminders(chatId));
    if (!result.ok) {
      return;
    }
    const ids = new Set((Array.isArray(result.data) ? result.data : []).map((item) => item.messageId));
    setReminderMessageIds(ids);
  }, [hasApi]);

  React.useEffect(() => {
    loadChats();
  }, [loadChats]);

  React.useEffect(() => {
    if (!hasApi || typeof window.api.getSettings !== "function") {
      return;
    }

    (async () => {
      const result = parseApiResult(await window.api.getSettings());
      if (!result.ok) {
        return;
      }
      setTheme(result.data.theme || "light");
    })();
  }, [hasApi]);

  React.useEffect(() => {
    const onResize = () => {
      const nextMode = getViewportMode(window.innerWidth);
      setViewportMode(nextMode);
      if (nextMode === "large") {
        setSidebarOpen(true);
        setIsSidebarCollapsed(false);
      } else if (nextMode === "small") {
        setSidebarOpen(false);
      } else {
        setSidebarOpen(true);
      }
    };

    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  React.useEffect(() => {
    const preventZoomWheel = (event) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
      }
    };
    window.addEventListener("wheel", preventZoomWheel, { passive: false });
    return () => window.removeEventListener("wheel", preventZoomWheel);
  }, []);

  React.useEffect(() => {
    document.body.dataset.theme = theme;
    document.body.dataset.viewport = viewportMode;
    document.body.dataset.fullscreen = isFullscreen ? "on" : "off";
  }, [theme, viewportMode, isFullscreen]);

  React.useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      setReminderMessageIds(new Set());
      return;
    }
    setViewKey((value) => value + 1);
    setVirtualScrollTop(0);
    setMessageHeights(new Map());
    shouldStickBottomRef.current = true;
    prevMessageCountRef.current = 0;
    loadMessages(activeChatId);
    loadReminders(activeChatId);
    if (viewportMode === "small") {
      setSidebarOpen(false);
    }
  }, [activeChatId, loadMessages, loadReminders, viewportMode]);

  React.useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
  }, [draft]);

  React.useEffect(() => {
    if (!hasApi || typeof window.api.onReminderNavigate !== "function") {
      return undefined;
    }

    const unsubscribe = window.api.onReminderNavigate((payload) => {
      if (!payload?.chatId || !payload?.messageId) {
        return;
      }
      setActiveChatId(payload.chatId);
      setPendingFocusMessageId(payload.messageId);
      setNotice("Reminder opened.");
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = setTimeout(() => setNotice(""), 1800);
    });

    return () => unsubscribe();
  }, [hasApi]);

  React.useEffect(() => {
    if (!hasApi || typeof window.api.getFullscreenState !== "function") {
      return undefined;
    }

    (async () => {
      const result = parseApiResult(await window.api.getFullscreenState());
      if (result.ok) {
        setIsFullscreen(Boolean(result.data?.fullscreen));
      }
    })();

    if (typeof window.api.onFullscreenChanged !== "function") {
      return undefined;
    }

    return window.api.onFullscreenChanged((payload) => {
      setIsFullscreen(Boolean(payload?.fullscreen));
    });
  }, [hasApi]);

  React.useEffect(() => {
    if (!pendingFocusMessageId) {
      return;
    }

    const index = messages.findIndex((entry) => entry.id === pendingFocusMessageId);
    if (index < 0) {
      return;
    }

    const list = messageListRef.current;
    if (!list) {
      return;
    }

    let offset = 0;
    for (let i = 0; i < index; i += 1) {
      const messageId = messages[i].id;
      offset += (messageHeights.get(messageId) ?? VIRTUAL_ROW_ESTIMATE) + VIRTUAL_GAP;
    }

    list.scrollTo({ top: Math.max(0, offset - Math.max(120, list.clientHeight / 2)), behavior: "smooth" });

    const timer = setTimeout(() => {
      const targetNode = messageRefs.current.get(pendingFocusMessageId);
      if (!targetNode) {
        return;
      }
      targetNode.scrollIntoView({ behavior: "smooth", block: "center" });
      setFocusedMessageId(pendingFocusMessageId);
      setPendingFocusMessageId(null);
      if (pulseTimerRef.current) {
        clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = setTimeout(() => setFocusedMessageId(null), 1400);
    }, 60);

    return () => clearTimeout(timer);
  }, [messages, pendingFocusMessageId, messageHeights]);

  React.useEffect(() => () => {
    if (pulseTimerRef.current) {
      clearTimeout(pulseTimerRef.current);
    }
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
  }, []);

  React.useEffect(() => {
    if (!hasApi) {
      return undefined;
    }

    const timeoutId = setTimeout(async () => {
      const dateRange = getDateRangeForFilter(searchFilter);
      if (!searchQuery.trim() && !dateRange) {
        setSearchResults([]);
        return;
      }

      setIsSearching(true);
      const result = parseApiResult(await window.api.searchMessages(searchQuery.trim(), dateRange));
      setIsSearching(false);

      if (!result.ok) {
        setError(result.error?.message ?? "Search failed.");
        return;
      }
      setSearchResults(Array.isArray(result.data) ? result.data : []);
    }, 220);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, searchFilter, hasApi]);

  React.useEffect(() => {
    setMessageHeights((prev) => {
      const ids = new Set(messages.map((message) => message.id));
      const next = new Map();
      let changed = false;
      prev.forEach((height, id) => {
        if (ids.has(id)) {
          next.set(id, height);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [messages]);

  React.useEffect(() => {
    const list = messageListRef.current;
    if (!list) {
      return;
    }

    if (needsBottomAlignRef.current && !pendingFocusMessageId) {
      list.scrollTo({ top: list.scrollHeight, behavior: "auto" });
      setVirtualScrollTop(list.scrollTop);
      needsBottomAlignRef.current = false;
      return;
    }

    if (!pendingFocusMessageId && shouldStickBottomRef.current && messages.length > prevMessageCountRef.current) {
      list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
      setVirtualScrollTop(list.scrollTop);
    }

    prevMessageCountRef.current = messages.length;
  }, [messages, pendingFocusMessageId]);

  const filteredChats = React.useMemo(() => chats.filter((chat) => {
    if (!chatQuery.trim()) {
      return true;
    }
    return chat.title.toLowerCase().includes(chatQuery.trim().toLowerCase());
  }), [chats, chatQuery]);

  const activeChat = chats.find((chat) => chat.id === activeChatId) ?? null;

  const createChat = async () => {
    setError("");
    const result = parseApiResult(await window.api.createChat({}));
    if (!result.ok) {
      setError(result.error?.message ?? "Failed to create chat.");
      return;
    }
    const chat = result.data;
    setChats((current) => [chat, ...current]);
    setActiveChatId(chat.id);
    setTitleDraft(chat.title || "New Chat");
    setIsEditingTitle(true);
  };

  const startEditTitle = () => {
    if (!activeChat) {
      return;
    }
    setTitleDraft(activeChat.title);
    setIsEditingTitle(true);
  };

  const saveTitle = async () => {
    if (!activeChat) {
      return;
    }
    const title = titleDraft.trim();
    if (!title) {
      setError("Chat title is required.");
      return;
    }
    setError("");
    const result = parseApiResult(await window.api.renameChat(activeChat.id, title));

    if (!result.ok) {
      setError(result.error?.message ?? "Failed to save chat title.");
      return;
    }
    await loadChats();
    setIsEditingTitle(false);
  };

  const deleteActiveChat = async () => {
    if (!activeChat) {
      return;
    }

    const result = parseApiResult(await window.api.deleteChat(activeChat.id));
    if (!result.ok) {
      setError(result.error?.message ?? "Failed to delete chat.");
      return;
    }

    const nextChats = await loadChats();
    setMessages([]);
    setReminderMessageIds(new Set());
    setIsEditingTitle(false);
    setTitleDraft("");
    setActiveChatId(nextChats[0]?.id ?? null);
    setDeleteConfirmOpen(false);
  };

  const openDeleteConfirm = () => {
    if (!activeChat) {
      return;
    }
    setDeleteConfirmOpen(true);
  };

  const sendMessage = async () => {
    const text = draft.trim();
    if (!text || !activeChatId || isSending) {
      return;
    }
    setIsSending(true);
    setError("");

    const result = parseApiResult(await window.api.sendMessage(activeChatId, { type: "text", content: text }));
    setIsSending(false);

    if (!result.ok) {
      setError(result.error?.message ?? "Failed to send message.");
      return;
    }

    setDraft("");
    setSendBounce(true);
    shouldStickBottomRef.current = true;
    setTimeout(() => setSendBounce(false), 280);
    await Promise.all([loadMessages(activeChatId), loadChats()]);
  };

  const sendAttachment = async () => {
    if (!activeChatId || typeof window.api.pickAttachment !== "function") {
      return;
    }
    const result = parseApiResult(await window.api.pickAttachment());
    if (!result.ok) {
      setError(result.error?.message ?? "Failed to pick attachment.");
      return;
    }
    if (!result.data) {
      return;
    }

    const attachment = result.data;
    const messageType = attachment.kind === "image" ? "image" : "file";
    const messageContent = attachment.kind === "image"
      ? { name: attachment.name, path: attachment.path, dataUrl: attachment.dataUrl, mime: attachment.mime }
      : { name: attachment.name, path: attachment.path, size: attachment.size, mime: attachment.mime };

    const sendResult = parseApiResult(await window.api.sendMessage(activeChatId, { type: messageType, content: messageContent }));

    if (!sendResult.ok) {
      setError(sendResult.error?.message ?? "Failed to send attachment.");
      return;
    }

    shouldStickBottomRef.current = true;
    await Promise.all([loadMessages(activeChatId), loadChats()]);
  };

  const jumpToSearchResult = (result) => {
    setActiveChatId(result.chatId);
    setPendingFocusMessageId(result.id);
    setActiveHighlightTerm(searchQuery.trim());
    if (viewportMode === "small") {
      setSidebarOpen(false);
    }
  };

  const openReminderModal = (messageId) => {
    setReminderDraft({
      open: true,
      messageId,
      time: toLocalDateTimeInputValue(Date.now() + 60 * 60 * 1000),
    });
  };

  const closeReminderModal = () => {
    setReminderDraft((current) => ({ ...current, open: false, messageId: null }));
  };

  const saveReminder = async () => {
    if (!reminderDraft.messageId || !reminderDraft.time) {
      return;
    }
    const triggerAt = new Date(reminderDraft.time).getTime();
    if (!Number.isFinite(triggerAt)) {
      setError("Invalid reminder date.");
      return;
    }

    const result = parseApiResult(await window.api.createReminder(reminderDraft.messageId, triggerAt));

    if (!result.ok) {
      setError(result.error?.message ?? "Failed to create reminder.");
      return;
    }

    setNotice("Reminder saved.");
    if (noticeTimerRef.current) {
      clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = setTimeout(() => setNotice(""), 1600);
    if (reminderDraft.messageId) {
      setReminderMessageIds((current) => new Set([...current, reminderDraft.messageId]));
    }
    closeReminderModal();
  };

  const toggleTheme = async () => {
    const nextTheme = theme === "dark" ? "light" : "dark";
    setTheme(nextTheme);
    if (typeof window.api.updateSettings !== "function") {
      return;
    }
    const result = parseApiResult(
      await window.api.updateSettings({
        theme: nextTheme,
        accentColor: nextTheme === "dark" ? "#7ba9ec" : "#2d86d8",
        animationLevel: "medium",
      })
    );
    if (!result.ok) {
      setError(result.error?.message ?? "Failed to save theme.");
    }
  };

  const toggleFullscreen = async () => {
    if (!hasApi || typeof window.api.toggleFullscreen !== "function") {
      return;
    }
    const result = parseApiResult(await window.api.toggleFullscreen());
    if (result.ok) {
      setIsFullscreen(Boolean(result.data?.fullscreen));
    }
  };

  const toggleSidebar = () => {
    if (viewportMode === "large") {
      return;
    }
    if (viewportMode === "medium") {
      setIsSidebarCollapsed((value) => !value);
      return;
    }
    setSidebarOpen((value) => !value);
  };

  const onComposerKeyDown = async (event) => {
    if (event.key !== "Enter") {
      return;
    }
    if (event.shiftKey) {
      return;
    }
    event.preventDefault();
    await sendMessage();
  };

  const onMessageListScroll = (event) => {
    const list = event.currentTarget;
    setVirtualScrollTop(list.scrollTop);
    const bottomGap = list.scrollHeight - list.scrollTop - list.clientHeight;
    shouldStickBottomRef.current = bottomGap < 90;
  };

  const setMessageRef = React.useCallback((messageId, node) => {
    if (node) {
      messageRefs.current.set(messageId, node);
    } else {
      messageRefs.current.delete(messageId);
    }
  }, []);

  const updateMessageHeight = React.useCallback((messageId, height) => {
    setMessageHeights((prev) => {
      const current = prev.get(messageId) ?? 0;
      if (Math.abs(current - height) < 1.5) {
        return prev;
      }
      const next = new Map(prev);
      next.set(messageId, Math.max(64, Math.ceil(height)));
      return next;
    });
  }, []);

  const virtualLayout = React.useMemo(() => {
    if (messages.length === 0) {
      return { start: 0, end: -1, topSpacer: 0, bottomSpacer: 0 };
    }

    const targetStart = Math.max(0, virtualScrollTop - VIRTUAL_OVERSCAN);
    const targetEnd = virtualScrollTop + Math.max(virtualViewportHeight, 640) + VIRTUAL_OVERSCAN;

    let cursor = 0;
    let start = 0;
    let end = messages.length - 1;
    let topSpacer = 0;

    for (let i = 0; i < messages.length; i += 1) {
      const rowHeight = (messageHeights.get(messages[i].id) ?? VIRTUAL_ROW_ESTIMATE) + VIRTUAL_GAP;
      if (cursor + rowHeight >= targetStart) {
        start = i;
        topSpacer = cursor;
        break;
      }
      cursor += rowHeight;
    }

    for (let i = start; i < messages.length; i += 1) {
      const rowHeight = (messageHeights.get(messages[i].id) ?? VIRTUAL_ROW_ESTIMATE) + VIRTUAL_GAP;
      cursor += rowHeight;
      if (cursor >= targetEnd) {
        end = i;
        break;
      }
    }

    let bottomSpacer = 0;
    for (let i = end + 1; i < messages.length; i += 1) {
      bottomSpacer += (messageHeights.get(messages[i].id) ?? VIRTUAL_ROW_ESTIMATE) + VIRTUAL_GAP;
    }

    return { start, end, topSpacer, bottomSpacer };
  }, [messages, messageHeights, virtualScrollTop, virtualViewportHeight]);

  const visibleMessages = React.useMemo(() => {
    if (virtualLayout.end < virtualLayout.start) {
      return [];
    }
    return messages.slice(virtualLayout.start, virtualLayout.end + 1);
  }, [messages, virtualLayout]);

  React.useEffect(() => {
    const list = messageListRef.current;
    if (!list) {
      return undefined;
    }

    const updateViewportHeight = () => setVirtualViewportHeight(list.clientHeight);
    updateViewportHeight();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", updateViewportHeight);
      return () => window.removeEventListener("resize", updateViewportHeight);
    }

    const observer = new ResizeObserver(updateViewportHeight);
    observer.observe(list);
    return () => observer.disconnect();
  }, [viewKey, isSidebarCollapsed, sidebarOpen, viewportMode]);

  const appClassName = [
    "app-shell",
    `mode-${viewportMode}`,
    sidebarOpen ? "sidebar-open" : "sidebar-closed",
    isSidebarCollapsed ? "sidebar-collapsed" : "",
  ].filter(Boolean).join(" ");

  const showSidebarAsDrawer = viewportMode === "small";
  const showHeader = true;

  return (
    <div className={appClassName}>
      {showSidebarAsDrawer && sidebarOpen ? (
        <button type="button" className="sidebar-overlay" aria-label="Close sidebar" onClick={() => setSidebarOpen(false)} />
      ) : null}

      <aside className="sidebar">
        <div className="sidebar-head">
          <div className="brand-wrap">
            <AppLogo className="brand-logo" />
            <div className="brand-copy">
              <h1>Windows Note</h1>
              <p>Private, calm notes</p>
            </div>
          </div>
          <div className="head-actions">
            <button type="button" className="ghost-btn icon-only-btn" onClick={toggleTheme} aria-label="Toggle theme">
              {theme === "dark" ? <SunIcon className="action-icon" /> : <MoonIcon className="action-icon" />}
            </button>
            <button type="button" className="ghost-btn" onClick={createChat}>+ New</button>
          </div>
        </div>

        <div className="search-wrap">
          <input type="search" value={chatQuery} onChange={(event) => setChatQuery(event.target.value)} placeholder="Search chats" aria-label="Search chats" />
        </div>

        <div className="search-wrap message-search-wrap">
          <input type="search" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Recall messages" aria-label="Search messages" />
          <div className="pill-row">
            {[["all", "All"], ["today", "Today"], ["week", "Week"], ["month", "Month"]].map(([filter, label]) => (
              <button key={filter} type="button" className={`pill ${searchFilter === filter ? "active" : ""}`} onClick={() => setSearchFilter(filter)}>
                {label}
              </button>
            ))}
          </div>
          {isSearching ? <p className="muted">Searching...</p> : null}
          {!isSearching && searchResults.length > 0 ? (
            <div className="search-results">
              {searchResults.slice(0, 8).map((result) => (
                <button key={result.id} type="button" className="search-result-row" onClick={() => jumpToSearchResult(result)}>
                  <span>{highlightText(asMessageContent(result.content), searchQuery.trim())}</span>
                  <time>{formatChatTime(result.createdAt)}</time>
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="chat-list">
          {isLoadingChats && <p className="muted">Loading chats...</p>}
          {!isLoadingChats && filteredChats.length === 0 && <p className="muted">No chats yet</p>}
          {filteredChats.map((chat) => (
            <button key={chat.id} type="button" className={`chat-row ${chat.id === activeChatId ? "active" : ""}`} onClick={() => setActiveChatId(chat.id)} title={chat.title}>
              <span className="chat-title">{chat.title}</span>
              {chat.isLocked ? <span className="lock-icon">[LOCK]</span> : null}
            </button>
          ))}
        </div>
      </aside>

      <section className="chat-panel" key={viewKey}>
        {showHeader ? (
          <header className="chat-header">
            <div className="header-leading">
              {viewportMode !== "large" ? <button type="button" className="ghost-btn" onClick={toggleSidebar} aria-label="Toggle sidebar">Menu</button> : null}
              {!isEditingTitle ? (
                <button type="button" className="title-edit-btn" onClick={startEditTitle} disabled={!activeChat}>{activeChat?.title ?? "Select a chat"}</button>
              ) : (
                <div className="title-edit-wrap">
                  <input type="text" value={titleDraft} onChange={(event) => setTitleDraft(event.target.value)} maxLength={80} aria-label="Edit chat title" />
                  <button type="button" className="ghost-btn" onClick={saveTitle}>Save</button>
                  <button type="button" className="ghost-btn" onClick={() => setIsEditingTitle(false)}>Cancel</button>
                </div>
              )}
            </div>
            <div className="header-actions">
              <button type="button" className="ghost-btn" onClick={toggleFullscreen}>{isFullscreen ? "Window" : "Fullscreen"}</button>
              {activeChat ? <button type="button" className="ghost-btn danger-btn" onClick={openDeleteConfirm}>Delete</button> : null}
            </div>
          </header>
        ) : null}

        <div ref={messageListRef} className="message-list" onScroll={onMessageListScroll}>
          {isLoadingChats && chats.length === 0 ? (
            <div className="empty-state">
              <AppLogo className="empty-logo" />
              <h3>Loading Windows Note...</h3>
              <p>Preparing your private chat space.</p>
            </div>
          ) : null}

          {messages.length === 0 && !isLoadingChats ? (
            <div className="empty-state">
              <AppLogo className="empty-logo" />
              <h3>Start chatting with yourself</h3>
              <p>Capture quick thoughts, reminders, and files in one quiet thread.</p>
            </div>
          ) : null}

          {messages.length > 0 ? <div style={{ height: `${virtualLayout.topSpacer}px` }} aria-hidden="true" /> : null}

          {visibleMessages.map((message) => (
            <VirtualMessageRow
              key={message.id}
              message={message}
              isFocused={focusedMessageId === message.id}
              hasReminder={reminderMessageIds.has(message.id)}
              activeHighlightTerm={activeHighlightTerm}
              onReminder={openReminderModal}
              onHeight={updateMessageHeight}
              onRef={setMessageRef}
            />
          ))}

          {messages.length > 0 ? <div style={{ height: `${virtualLayout.bottomSpacer}px` }} aria-hidden="true" /> : null}
        </div>

        <footer className="composer">
          <textarea ref={textareaRef} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={onComposerKeyDown} placeholder="Write to yourself..." rows={1} aria-label="Message input" />
          <button type="button" className="ghost-btn attach-btn" aria-label="Attach file" onClick={sendAttachment}>Attach</button>
          <button type="button" className={`send-btn ${sendBounce ? "bounce" : ""}`} onClick={sendMessage} disabled={!activeChatId || isSending}>Send</button>
        </footer>
      </section>

      {reminderDraft.open ? (
        <div className="modal-overlay" role="presentation" onClick={closeReminderModal}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-label="Create reminder" onClick={(event) => event.stopPropagation()}>
            <h3>Add Reminder</h3>
            <input type="datetime-local" value={reminderDraft.time} onChange={(event) => setReminderDraft((current) => ({ ...current, time: event.target.value }))} />
            <div className="modal-actions">
              <button type="button" className="ghost-btn" onClick={closeReminderModal}>Cancel</button>
              <button type="button" className="send-btn" onClick={saveReminder}>Save</button>
            </div>
          </section>
        </div>
      ) : null}

      {deleteConfirmOpen && activeChat ? (
        <div className="modal-overlay" role="presentation" onClick={() => setDeleteConfirmOpen(false)}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-label="Delete chat confirmation" onClick={(event) => event.stopPropagation()}>
            <h3>Delete Chat</h3>
            <p className="muted">Delete "{activeChat.title}" permanently? This action cannot be undone.</p>
            <div className="modal-actions">
              <button type="button" className="ghost-btn" onClick={() => setDeleteConfirmOpen(false)}>Cancel</button>
              <button type="button" className="ghost-btn danger-btn" onClick={deleteActiveChat}>Delete</button>
            </div>
          </section>
        </div>
      ) : null}

      {notice ? <div className="notice-toast">{notice}</div> : null}
      {error ? <div className="error-toast">{error}</div> : null}
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
