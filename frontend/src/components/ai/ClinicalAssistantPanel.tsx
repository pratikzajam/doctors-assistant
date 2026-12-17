import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Loader2,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { aiApi } from '../../api/ai.api';
import { getApiErrorMessage } from '../../api/client';
import { ChatConversation, ChatMessage, Patient } from '../../types';
import { ClinicalMessageCard } from './ClinicalMessageCard';

interface ClinicalAssistantPanelProps {
  patient: Patient;
}

const SUGGESTED_QUESTIONS = [
  "Give me a summary of this patient's medical history.",
  'Compare the last two blood reports and highlight abnormal values.',
  "What was the patient's previous HbA1c and fasting glucose?",
  'What medications were previously recorded?',
  'Are there any missing details or inconsistencies in the records?',
];

export function ClinicalAssistantPanel({ patient }: ClinicalAssistantPanelProps) {
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [creatingConv, setCreatingConv] = useState(false);
  const [deletingConvId, setDeletingConvId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const skipNextFetchConvIdRef = useRef<string | null>(null);

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    setError(null);
    try {
      const list = await aiApi.listConversations(patient.id);
      setConversations(list);
      if (list.length > 0) {
        setActiveConvId(list[0].id);
      } else {
        setActiveConvId(null);
        setMessages([]);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load AI conversations'));
    } finally {
      setLoadingList(false);
    }
  }, [patient.id]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!activeConvId) {
      setMessages([]);
      return;
    }
    if (skipNextFetchConvIdRef.current === activeConvId) {
      skipNextFetchConvIdRef.current = null;
      return;
    }
    setLoadingThread(true);
    aiApi
      .getConversation(activeConvId)
      .then((conv) => setMessages(conv.messages ?? []))
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load conversation messages')))
      .finally(() => setLoadingThread(false));
  }, [activeConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleNewConversation = async () => {
    setError(null);
    setCreatingConv(true);
    try {
      const created = await aiApi.createConversation(patient.id);
      skipNextFetchConvIdRef.current = created.id;
      setConversations((prev) => [created, ...prev]);
      setActiveConvId(created.id);
      setMessages([]);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not start a new conversation'));
    } finally {
      setCreatingConv(false);
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    if (!window.confirm('Delete this conversation history?')) return;
    setDeletingConvId(convId);
    try {
      await aiApi.deleteConversation(convId);
      const remaining = conversations.filter((c) => c.id !== convId);
      setConversations(remaining);
      if (activeConvId === convId) {
        setActiveConvId(remaining[0]?.id ?? null);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete conversation'));
    } finally {
      setDeletingConvId(null);
    }
  };

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setError(null);
    setSending(true);
    setDraft('');

    try {
      let convId = activeConvId;
      if (!convId) {
        const created = await aiApi.createConversation(patient.id);
        skipNextFetchConvIdRef.current = created.id;
        setConversations((prev) => [created, ...prev]);
        convId = created.id;
        setActiveConvId(convId);
      }

      const optimisticUserMsg: ChatMessage = {
        id: `temp-${Date.now()}`,
        conversationId: convId,
        role: 'USER',
        content: trimmed,
        structuredPayload: null,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, optimisticUserMsg]);

      const result = await aiApi.sendMessage(convId, trimmed);

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticUserMsg.id),
        result.userMessage,
        result.assistantMessage,
      ]);

      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? { ...c, title: result.conversationTitle, updatedAt: new Date().toISOString() }
            : c,
        ),
      );
    } catch (err) {
      setError(getApiErrorMessage(err, 'AI assistant could not generate a response'));
      // Reload thread to ensure clean state if optimistic message failed
      if (activeConvId) {
        aiApi
          .getConversation(activeConvId)
          .then((conv) => setMessages(conv.messages ?? []))
          .catch(() => {});
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(draft);
  };

  return (
    <div className="flex h-[680px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:flex-row">
      {/* Conversation History Sidebar */}
      <aside className="flex w-full shrink-0 flex-col border-b border-slate-200 bg-slate-50 lg:w-72 lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
            Patient Chats
          </span>
          <button
            type="button"
            disabled={creatingConv || sending}
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {creatingConv ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <MessageSquarePlus className="h-3.5 w-3.5" />
            )}
            {creatingConv ? 'Creating...' : 'New'}
          </button>
        </div>

        <div className="max-h-40 flex-1 space-y-1 overflow-y-auto p-2 lg:max-h-none">
          {loadingList ? (
            <p className="p-3 text-xs text-slate-500">Loading chats...</p>
          ) : conversations.length === 0 ? (
            <p className="p-3 text-xs text-slate-500">
              Ask a question to start a clinical support thread for {patient.fullName}.
            </p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs transition-colors ${
                  activeConvId === conv.id
                    ? 'bg-teal-50 font-semibold text-teal-800'
                    : 'text-slate-700 hover:bg-slate-200/60'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveConvId(conv.id)}
                  className="min-w-0 flex-1 truncate text-left"
                >
                  {conv.title}
                </button>
                <button
                  type="button"
                  disabled={deletingConvId === conv.id}
                  onClick={() => handleDeleteConversation(conv.id)}
                  className="rounded p-1 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-100"
                  title="Delete conversation"
                >
                  {deletingConvId === conv.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-rose-600" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))
          )}
        </div>
      </aside>

      {/* Main Chat Pane */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Patient Context Indicator */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-teal-50/50 px-5 py-3">
          <div className="flex items-center gap-2 text-xs">
            <ShieldCheck className="h-4 w-4 text-teal-700" />
            <span className="font-semibold text-slate-900">
              Active Patient Context: {patient.fullName} ({patient.patientCode})
            </span>
          </div>
          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-teal-800 shadow-2xs">
            Strict SQL + pgvector patient isolation active
          </span>
        </div>

        {/* Messages Area */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4 sm:p-5">
          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loadingThread ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-7 w-7 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" />
            </div>
          ) : messages.length === 0 ? (
            <div className="mx-auto max-w-xl space-y-4 py-6 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Clinical Support for {patient.fullName}
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Retrieves structured lab values, consultation notes, and uploaded reports strictly for this patient.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                {SUGGESTED_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    disabled={sending}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => <ClinicalMessageCard key={msg.id} message={msg} />)
          )}

          {sending && (
            <div className="flex justify-start">
              <div className="flex max-w-md items-center gap-3 rounded-2xl rounded-tl-xs border border-teal-200 bg-white px-4 py-3 text-xs text-slate-700 shadow-xs">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-teal-600" />
                <div>
                  <p className="font-semibold text-slate-900">
                    Analyzing {patient.fullName}&apos;s records...
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Querying SQL observations, pgvector documents &amp; Gemini clinical support
                  </p>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="flex items-end gap-2 border-t border-slate-200 bg-white p-3 sm:p-4"
        >
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                sendQuestion(draft);
              }
            }}
            placeholder={`Ask about ${patient.fullName}'s history, labs, medications, or trends...`}
            className="flex-1 resize-none rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-teal-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            <span>{sending ? 'Analyzing...' : 'Ask'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
