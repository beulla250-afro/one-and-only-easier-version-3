import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, MessageSquare, Search, Send, Users, X } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { ChatThread, RecipientOption } from '../types';
import { UserAvatar } from './UserAvatar';

interface SmartRecipientModalProps {
  open: boolean;
  draftMessage: string;
  darkMode?: boolean;
  onClose: () => void;
  onSent: (chat: ChatThread) => void;
}

export const SmartRecipientModal: React.FC<SmartRecipientModalProps> = ({
  open,
  draftMessage,
  darkMode = false,
  onClose,
  onSent,
}) => {
  const [recipients, setRecipients] = useState<RecipientOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'clients' | 'staff'>('all');
  const [selectedRecipientId, setSelectedRecipientId] = useState<string | null>(null);
  const [selectedOrderChatId, setSelectedOrderChatId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSearch('');
    setSelectedRecipientId(null);
    setSelectedOrderChatId(null);
    setLoading(true);
    apiRequest<{ recipients: RecipientOption[] }>('/api/recipients')
      .then((res) => setRecipients(res.recipients || []))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load recipients.'))
      .finally(() => setLoading(false));
  }, [open]);

  const filteredRecipients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recipients.filter((r) => {
      if (roleFilter === 'clients' && r.role !== 'client') return false;
      if (roleFilter === 'staff' && r.role === 'client') return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.worker_category_name || '').toLowerCase().includes(q) ||
        r.role.toLowerCase().includes(q)
      );
    });
  }, [recipients, search, roleFilter]);

  const selectedRecipient = useMemo(
    () => recipients.find((r) => r.id === selectedRecipientId) || null,
    [recipients, selectedRecipientId]
  );

  const handleSelectRecipient = (r: RecipientOption) => {
    setSelectedRecipientId(r.id);
    if (r.recent_chats && r.recent_chats.length > 0) {
      setSelectedOrderChatId(r.recent_chats[0].id);
    } else {
      setSelectedOrderChatId(r.existing_chat_id || null);
    }
  };

  const handleConfirmSend = async () => {
    if (!selectedRecipient || !draftMessage.trim()) return;
    setSending(true);
    setError(null);
    try {
      let targetChatId = selectedOrderChatId || selectedRecipient.existing_chat_id;
      let targetChat: ChatThread | null = null;

      if (!targetChatId) {
        const opened = await apiRequest<{ chat: ChatThread }>('/api/chats/open-direct', {
          method: 'POST',
          body: JSON.stringify({ recipientId: selectedRecipient.id }),
        });
        targetChat = opened.chat;
        targetChatId = opened.chat.id;
      }

      await apiRequest(`/api/chats/${targetChatId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: draftMessage.trim(), messageType: 'text', attachmentIds: [] }),
      });

      if (!targetChat) {
        const opened = await apiRequest<{ chat: ChatThread }>('/api/chats/open-direct', {
          method: 'POST',
          body: JSON.stringify({ recipientId: selectedRecipient.id }),
        });
        targetChat = opened.chat;
      }
      onSent(targetChat);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  const surfaceCls = darkMode
    ? 'border-white/10 bg-[#141720] text-stone-100'
    : 'border-stone-200 bg-white text-[#111315]';
  const mutedCls = darkMode ? 'text-stone-400' : 'text-stone-500';
  const inputCls = darkMode
    ? 'border-white/15 bg-[#0C0E13] text-white placeholder:text-stone-500'
    : 'border-stone-300 bg-stone-50 text-[#111315] placeholder:text-stone-400';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`flex w-full max-w-xl flex-col rounded-2xl border shadow-2xl max-h-[88vh] overflow-hidden ${surfaceCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-current/10 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0E5D2D]/15 text-emerald-500">
              <MessageSquare className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-sm font-semibold">Select Recipient or Conversation</h3>
              <p className={`text-[11px] ${mutedCls}`}>
                Recent conversations shown first · Search clients or studio staff
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cancel and keep draft"
            className={`rounded-lg p-1.5 cursor-pointer ${darkMode ? 'hover:bg-white/10 text-stone-400' : 'hover:bg-stone-100 text-stone-500'}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Message Preview */}
        <div
          className={`border-b px-5 py-2.5 text-xs shrink-0 ${
            darkMode ? 'border-white/10 bg-[#0C0E13]' : 'border-stone-200 bg-emerald-50/60'
          }`}
        >
          <span className={`block text-[10px] font-semibold uppercase tracking-wider ${mutedCls}`}>
            Message Draft
          </span>
          <p className="mt-0.5 line-clamp-2 font-medium">{draftMessage}</p>
        </div>

        {/* Search & Filters */}
        <div className="border-b border-current/10 px-5 py-3 space-y-2.5 shrink-0">
          <div className="relative">
            <Search className={`absolute left-3 top-2.5 h-4 w-4 ${mutedCls}`} />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, email, or department..."
              className={`w-full rounded-xl border pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#0E5D2D] ${inputCls}`}
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                ['all', 'All Contacts'],
                ['clients', 'Customers'],
                ['staff', 'Team & Staff'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRoleFilter(key)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                  roleFilter === key
                    ? 'bg-[#0E5D2D] text-white'
                    : darkMode
                    ? 'bg-white/[0.06] text-stone-300 hover:bg-white/10'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="mx-5 mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400 shrink-0">
            {error}
          </div>
        )}

        {/* Scrollable Recipient List */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
          {loading ? (
            <p className={`py-8 text-center text-xs ${mutedCls}`}>Loading conversations &amp; contacts...</p>
          ) : filteredRecipients.length === 0 ? (
            <div className={`py-8 text-center text-xs ${mutedCls}`}>
              <Users className="mx-auto h-6 w-6 opacity-50 mb-1.5" />
              No matching contacts found.
            </div>
          ) : (
            filteredRecipients.map((r) => {
              const selected = r.id === selectedRecipientId;
              return (
                <div key={r.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectRecipient(r)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? darkMode
                          ? 'border-emerald-500 bg-emerald-500/15'
                          : 'border-[#0E5D2D] bg-emerald-50'
                        : darkMode
                        ? 'border-white/10 bg-[#0C0E13] hover:bg-white/[0.05]'
                        : 'border-stone-200 bg-white hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <UserAvatar
                        src={r.avatar_url}
                        name={r.name}
                        size="md"
                        showPresence
                        isOnline={r.is_online}
                        darkMode={darkMode}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-xs font-semibold">{r.name}</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium capitalize shrink-0 ${
                              r.role === 'client'
                                ? darkMode
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-sky-50 text-sky-800'
                                : darkMode
                                ? 'bg-white/10 text-stone-300'
                                : 'bg-stone-100 text-stone-700'
                            }`}
                          >
                            {r.worker_category_name || (r.role === 'client' ? 'Customer' : r.role)}
                          </span>
                        </div>
                        <p className={`truncate text-[11px] ${mutedCls}`}>
                          {r.last_message_preview || r.phone || r.email || 'Start direct conversation'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {(r.unread_count || 0) > 0 && (
                        <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[10px] font-bold text-white">
                          {r.unread_count}
                        </span>
                      )}
                      {selected ? (
                        <Check className="h-4 w-4 text-emerald-500" />
                      ) : (
                        <ChevronRight className={`h-4 w-4 ${mutedCls}`} />
                      )}
                    </div>
                  </button>

                  {/* Multi-order chat disambiguation when selected customer has multiple order threads */}
                  {selected && r.recent_chats && r.recent_chats.length > 1 && (
                    <div
                      className={`ml-11 rounded-xl border p-2.5 space-y-1.5 text-xs ${
                        darkMode ? 'border-white/10 bg-[#10131A]' : 'border-stone-200 bg-stone-50'
                      }`}
                    >
                      <p className={`text-[10px] font-semibold uppercase tracking-wider ${mutedCls}`}>
                        Multiple Order Threads — Choose Conversation:
                      </p>
                      {r.recent_chats.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedOrderChatId(c.id)}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left cursor-pointer ${
                            selectedOrderChatId === c.id
                              ? 'border-emerald-500 bg-emerald-500/15 font-semibold'
                              : darkMode
                              ? 'border-white/10 hover:bg-white/[0.06]'
                              : 'border-stone-200 bg-white hover:bg-stone-100'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate">{c.title}</p>
                            {c.last_message_preview && (
                              <p className={`truncate text-[10px] ${mutedCls}`}>{c.last_message_preview}</p>
                            )}
                          </div>
                          <span className={`font-mono text-[10px] shrink-0 ${mutedCls}`}>
                            {new Date(c.last_message_at).toLocaleDateString()}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-3 border-t border-current/10 px-5 py-3.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-xs font-medium cursor-pointer ${
              darkMode
                ? 'border-white/15 text-stone-300 hover:bg-white/10'
                : 'border-stone-300 text-stone-700 hover:bg-stone-100'
            }`}
          >
            Cancel (Keep Draft)
          </button>
          <button
            type="button"
            disabled={!selectedRecipient || sending}
            onClick={handleConfirmSend}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5D2D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" />
            {sending
              ? 'Sending...'
              : selectedRecipient
              ? `Send to ${selectedRecipient.name.split(' ')[0]}`
              : 'Select Recipient to Send'}
          </button>
        </div>
      </div>
    </div>
  );
};
