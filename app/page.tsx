"use client";

import { useState, useRef, useEffect, FormEvent, useCallback } from "react";

const MODELS = [
  { id: "anthropic/claude-opus-4.5", label: "Claude Opus 4.5" },
  { id: "anthropic/claude-opus-4.6", label: "Claude Opus 4.6" },
  { id: "openai/gpt-5.2", label: "GPT-5.2" },
  { id: "google/gemini-3-pro-preview", label: "Gemini 3 Pro" },
  { id: "google/gemini-3-flash-preview", label: "Gemini 3 Flash" },
];

type Message = { role: "user" | "assistant"; content: string };

type UsageData = {
  data?: {
    usage?: number;
    limit?: number | null;
    is_free_tier?: boolean;
    rate_limit?: { requests?: number; interval?: string };
  };
};

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [model, setModel] = useState(MODELS[0].id);
  const [isStreaming, setIsStreaming] = useState(false);
  const [dark, setDark] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [customApiKey, setCustomApiKey] = useState("");
  const [usageData, setUsageData] = useState<UsageData | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
    const saved = sessionStorage.getItem("customApiKey");
    if (saved) setCustomApiKey(saved);
  }, []);

  const fetchUsage = useCallback(async (key?: string) => {
    setUsageLoading(true);
    try {
      const res = await fetch("/api/usage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ apiKey: key || undefined }),
      });
      if (res.ok) {
        setUsageData(await res.json());
      } else {
        setUsageData(null);
      }
    } catch {
      setUsageData(null);
    }
    setUsageLoading(false);
  }, []);

  useEffect(() => {
    fetchUsage(customApiKey || undefined);
  }, [fetchUsage, customApiKey]);

  function handleApiKeyChange(value: string) {
    setCustomApiKey(value);
    if (value) {
      sessionStorage.setItem("customApiKey", value);
    } else {
      sessionStorage.removeItem("customApiKey");
    }
  }

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("theme", next ? "dark" : "light");
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || isStreaming) return;

    const userMsg: Message = { role: "user", content: text };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsStreaming(true);

    setMessages([...newMessages, { role: "assistant", content: "" }]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: newMessages,
          model,
          customApiKey: customApiKey || undefined,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        setMessages([
          ...newMessages,
          { role: "assistant", content: `error: ${errText}` },
        ]);
        setIsStreaming(false);
        return;
      }

      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let assistantContent = "";
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const data = trimmed.slice(6);
          if (data === "[DONE]") break;

          try {
            const parsed = JSON.parse(data);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              assistantContent += delta;
              setMessages([
                ...newMessages,
                { role: "assistant", content: assistantContent },
              ]);
            }
          } catch {
            // skip malformed chunks
          }
        }
      }
    } catch (err) {
      setMessages([
        ...newMessages,
        {
          role: "assistant",
          content: `error: ${err instanceof Error ? err.message : "unknown error"}`,
        },
      ]);
    }

    setIsStreaming(false);
  }

  const usage = usageData?.data;

  return (
    <div className="flex flex-col h-dvh max-w-2xl mx-auto">
      {/* Sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/30 z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed top-0 left-0 h-full w-72 z-50 bg-white dark:bg-neutral-950 border-r border-neutral-200 dark:border-neutral-800 transform transition-transform duration-200 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
          <span className="text-sm font-medium text-neutral-700 dark:text-neutral-300">
            Settings
          </span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
            aria-label="Close sidebar"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="px-4 py-4 space-y-6 overflow-y-auto h-[calc(100%-49px)]">
          {/* Custom API Key */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">
              OpenRouter API Key
            </label>
            <div className="flex gap-2">
              <input
                type="password"
                value={customApiKey}
                onChange={(e) => handleApiKeyChange(e.target.value)}
                placeholder="sk-or-..."
                className="flex-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded px-2 py-1.5 text-sm text-neutral-900 dark:text-neutral-200 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 placeholder:text-neutral-400 dark:placeholder:text-neutral-600 font-mono"
              />
              {customApiKey && (
                <button
                  onClick={() => handleApiKeyChange("")}
                  className="text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors px-2"
                >
                  clear
                </button>
              )}
            </div>
            <p className="text-[11px] text-neutral-400 dark:text-neutral-600">
              Session only — cleared when you close this tab.
            </p>
          </div>

          {/* Usage */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">
                Usage
              </label>
              <button
                onClick={() => fetchUsage(customApiKey || undefined)}
                disabled={usageLoading}
                className="text-xs text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors disabled:opacity-40"
              >
                {usageLoading ? "..." : "refresh"}
              </button>
            </div>

            {usage ? (
              <div className="space-y-1.5 text-sm text-neutral-700 dark:text-neutral-300">
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-neutral-400">Credits used</span>
                  <span>${(usage.usage ?? 0).toFixed(4)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500 dark:text-neutral-400">Limit</span>
                  <span>{usage.limit != null ? `$${usage.limit.toFixed(2)}` : "unlimited"}</span>
                </div>
                {usage.is_free_tier && (
                  <span className="inline-block text-[11px] bg-neutral-200 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400 rounded px-1.5 py-0.5">
                    free tier
                  </span>
                )}
                {usage.rate_limit && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500 dark:text-neutral-400">Rate limit</span>
                    <span>{usage.rate_limit.requests}/{usage.rate_limit.interval}</span>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-neutral-400 dark:text-neutral-600">
                {usageLoading ? "Loading..." : "Unable to fetch usage."}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setSidebarOpen(true)}
            className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 transition-colors"
            aria-label="Open sidebar"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <h1 className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
            atharva-gpt
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="bg-neutral-100 dark:bg-neutral-900 text-sm text-neutral-700 dark:text-neutral-300 border border-neutral-300 dark:border-neutral-700 rounded px-2 py-1 outline-none focus:border-neutral-400 dark:focus:border-neutral-500"
          >
            {MODELS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <button
            onClick={toggleTheme}
            className="text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200 text-lg leading-none transition-colors"
            aria-label="Toggle theme"
          >
            {dark ? "\u2600\uFE0F" : "\u{1F319}"}
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <p className="text-neutral-400 dark:text-neutral-600 text-sm text-center mt-20">
            say something — i&apos;ll respond like atharva
          </p>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[80%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap ${
                msg.role === "user"
                  ? "bg-neutral-200 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-200"
                  : "text-neutral-700 dark:text-neutral-300"
              }`}
            >
              {msg.content}
              {msg.role === "assistant" &&
                isStreaming &&
                i === messages.length - 1 && (
                  <span className="inline-block w-1.5 h-4 bg-neutral-400 dark:bg-neutral-500 ml-0.5 animate-pulse" />
                )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="px-4 py-3 border-t border-neutral-200 dark:border-neutral-800"
      >
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="type something..."
            className="flex-1 bg-neutral-100 dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 rounded-lg px-3 py-2 text-sm text-neutral-900 dark:text-neutral-200 outline-none focus:border-neutral-400 dark:focus:border-neutral-500 placeholder:text-neutral-400 dark:placeholder:text-neutral-600"
            disabled={isStreaming}
          />
          <button
            type="submit"
            disabled={isStreaming || !input.trim()}
            className="bg-neutral-200 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 text-sm px-4 py-2 rounded-lg hover:bg-neutral-300 dark:hover:bg-neutral-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            send
          </button>
        </div>
      </form>
    </div>
  );
}
