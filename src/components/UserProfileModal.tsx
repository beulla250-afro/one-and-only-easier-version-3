import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Clock,
  Mail,
  MessageSquare,
  Phone,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { formatPhoneDisplay } from '../lib/phone';
import type { UserPublicProfilePayload, UserRole } from '../types';
import { UserAvatar } from './UserAvatar';

interface GroupParticipantInfo {
  id: string;
  name: string;
  role: UserRole;
  avatar_url?: string | null;
  is_available?: number;
  worker_category_name?: string | null;
  participant_role?: string;
  is_online?: boolean;
}

interface GroupInfoData {
  id: string;
  title: string;
  chat_type: string;
  is_default_group?: number;
  is_private_job?: number;
  allow_worker_posts?: number;
  created_at?: number;
  participants: GroupParticipantInfo[];
}

export interface ProfileModalTarget {
  userId?: string | null;
  chatId?: string | null;
  fallbackName?: string | null;
  fallbackRole?: string | null;
  fallbackAvatarUrl?: string | null;
}

interface UserProfileModalProps {
  target: ProfileModalTarget | null;
  viewerRole: UserRole;
  darkMode?: boolean;
  onClose: () => void;
  onOpenChatWithUser?: (userId: string) => void;
  onOpenExistingChat?: (chatId: string) => void;
}

interface ExtendedProfilePayload extends UserPublicProfilePayload {
  normalized_phone?: string | null;
  joined_at?: number;
  recent_orders_count?: number;
  recent_chats?: Array<{ id: string; title: string; last_message_at: number }>;
}

function roleLabel(role?: string | null, category?: string | null): string {
  if (category) return category;
  if (role === 'manager') return 'Admin / System Manager';
  if (role === 'receptionist') return 'Reception Desk';
  if (role === 'agent') return 'Operations Agent';
  if (role === 'worker') return 'Production Staff';
  if (role === 'client') return 'Customer';
  return 'Team Member';
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  target,
  viewerRole,
  darkMode = false,
  onClose,
  onOpenChatWithUser,
  onOpenExistingChat,
}) => {
  const [selectedUserId, setSelectedUserId] = useState<string | null>(target?.userId || null);
  const [profile, setProfile] = useState<ExtendedProfilePayload | null>(null);
  const [groupInfo, setGroupInfo] = useState<GroupInfoData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedUserId(target?.userId || null);
    setProfile(null);
    setGroupInfo(null);
    setError(null);
  }, [target?.userId, target?.chatId]);

  useEffect(() => {
    if (!target) return;

    if (selectedUserId) {
      setLoading(true);
      setError(null);
      apiRequest<{ profile: ExtendedProfilePayload }>(`/api/users/${selectedUserId}/profile`)
        .then((res) => setProfile(res.profile))
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load profile.'))
        .finally(() => setLoading(false));
      return;
    }

    if (target.chatId) {
      setLoading(true);
      setError(null);
      apiRequest<{ group: GroupInfoData }>(`/api/chats/${target.chatId}/group-info`)
        .then((res) => setGroupInfo(res.group))
        .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load conversation info.'))
        .finally(() => setLoading(false));
    }
  }, [target, selectedUserId]);

  if (!target) return null;

  const isStaffViewer = viewerRole !== 'client';
  const surfaceCls = darkMode
    ? 'border-white/10 bg-[#141720] text-stone-100'
    : 'border-stone-200 bg-white text-[#111315]';
  const mutedCls = darkMode ? 'text-stone-400' : 'text-stone-500';
  const cardCls = darkMode ? 'border-white/10 bg-[#0C0E13]' : 'border-stone-200 bg-stone-50';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-md rounded-2xl border p-5 shadow-2xl max-h-[88vh] overflow-y-auto ${surfaceCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-current/10">
          <div className="flex items-center gap-2">
            {groupInfo && selectedUserId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedUserId(null);
                  setProfile(null);
                }}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  darkMode ? 'bg-white/10 hover:bg-white/15' : 'bg-stone-100 hover:bg-stone-200'
                }`}
              >
                ← Back to Group
              </button>
            )}
            <h3 className="font-display text-sm font-semibold">
              {selectedUserId ? 'Account Profile' : 'Group & Members Info'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile dialog"
            className={`rounded-lg p-1.5 cursor-pointer ${darkMode ? 'hover:bg-white/10 text-stone-400' : 'hover:bg-stone-100 text-stone-500'}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && (
          <p className={`py-8 text-center text-xs ${mutedCls}`}>Loading details...</p>
        )}

        {error && !loading && (
          <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
            {error}
          </div>
        )}

        {!loading && selectedUserId && (profile || target.fallbackName) && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-4">
              <UserAvatar
                src={profile?.avatar_url ?? target.fallbackAvatarUrl}
                name={profile?.name ?? target.fallbackName}
                size="xl"
                showPresence
                isOnline={Boolean(profile?.is_online)}
                darkMode={darkMode}
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-base font-bold truncate">
                  {profile?.name || target.fallbackName}
                </h4>
                <p className="mt-0.5 text-xs font-medium text-emerald-500">
                  {roleLabel(profile?.role || target.fallbackRole, profile?.worker_category_name)}
                </p>
                <div className={`mt-1 flex flex-wrap items-center gap-2 text-[11px] ${mutedCls}`}>
                  <span className="inline-flex items-center gap-1">
                    <span
                      className={`h-2 w-2 rounded-full ${profile?.is_online ? 'bg-emerald-500' : 'bg-stone-400'}`}
                    />
                    {profile?.is_online
                      ? 'Online now'
                      : profile?.last_seen_at
                      ? `Last seen ${new Date(profile.last_seen_at).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}`
                      : 'Offline'}
                  </span>
                  {profile?.desk_focus && (
                    <span className="capitalize">· {profile.desk_focus} desk</span>
                  )}
                </div>
              </div>
            </div>

            {profile && (profile.phone || profile.email) && (
              <div className={`rounded-xl border p-3.5 space-y-2 text-xs ${cardCls}`}>
                <p className={`text-[10px] font-semibold uppercase tracking-wider ${mutedCls}`}>
                  Contact Details
                </p>
                {profile.phone && (
                  <div className="flex items-center gap-2">
                    <Phone className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    <span className="font-mono">{formatPhoneDisplay(profile.phone)}</span>
                  </div>
                )}
                {profile.email && (
                  <div className="flex items-center gap-2">
                    <Mail className="h-3.5 w-3.5 text-sky-500 shrink-0" />
                    <span className="truncate">{profile.email}</span>
                  </div>
                )}
              </div>
            )}

            {viewerRole === 'client' && profile?.role !== 'client' && (
              <div className={`rounded-xl border p-3 text-xs ${cardCls} ${mutedCls}`}>
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-500">
                  <Shield className="h-3.5 w-3.5" />
                  Verified Studio Representative
                </span>
                <p className="mt-1">
                  All official studio communication, proofs, and deliveries are handled securely through this workspace.
                </p>
              </div>
            )}

            {isStaffViewer && profile && profile.role === 'client' && (
              <div className={`rounded-xl border p-3.5 space-y-2 text-xs ${cardCls}`}>
                <div className="flex items-center justify-between">
                  <span className="font-semibold inline-flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5 text-amber-500" />
                    Customer Activity
                  </span>
                  <span className="font-mono font-semibold">
                    {profile.recent_orders_count ?? 0} orders
                  </span>
                </div>
                {profile.recent_chats && profile.recent_chats.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {profile.recent_chats.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onOpenExistingChat?.(c.id);
                          onClose();
                        }}
                        className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left cursor-pointer ${
                          darkMode
                            ? 'border-white/10 hover:bg-white/[0.06]'
                            : 'border-stone-200 bg-white hover:bg-stone-100'
                        }`}
                      >
                        <span className="truncate font-medium">{c.title}</span>
                        <span className={`text-[10px] font-mono shrink-0 ml-2 ${mutedCls}`}>
                          {new Date(c.last_message_at).toLocaleDateString()}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {profile?.joined_at && (
              <div className={`flex items-center gap-1.5 text-[11px] ${mutedCls}`}>
                <Clock className="h-3.5 w-3.5" />
                <span>Account active since {new Date(profile.joined_at).toLocaleDateString()}</span>
              </div>
            )}

            {isStaffViewer && onOpenChatWithUser && selectedUserId && (
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    onOpenChatWithUser(selectedUserId);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0E5D2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Open Direct Chat
                </button>
              </div>
            )}
          </div>
        )}

        {!loading && !selectedUserId && groupInfo && (
          <div className="mt-4 space-y-4">
            <div className="flex items-center gap-3.5">
              <UserAvatar isGroup size="lg" darkMode={darkMode} name={groupInfo.title} />
              <div className="min-w-0 flex-1">
                <h4 className="text-base font-bold truncate">{groupInfo.title}</h4>
                <p className={`text-xs ${mutedCls}`}>
                  {groupInfo.is_private_job === 1
                    ? 'Private Job Collaboration Chat'
                    : groupInfo.is_default_group === 1
                    ? 'Company Team Channel'
                    : 'Workmate Group Conversation'}{' '}
                  · {groupInfo.participants.length} members
                </p>
              </div>
            </div>

            <div className={`rounded-xl border p-3 space-y-2 ${cardCls}`}>
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-emerald-500" />
                  Channel Members
                </span>
                <span className={`text-[11px] font-normal ${mutedCls}`}>
                  {groupInfo.participants.filter((p) => p.is_online).length} online
                </span>
              </div>

              <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {groupInfo.participants.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedUserId(p.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                      darkMode
                        ? 'border-white/10 hover:bg-white/[0.06]'
                        : 'border-stone-200 bg-white hover:bg-stone-100'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar
                        src={p.avatar_url}
                        name={p.name}
                        size="sm"
                        showPresence
                        isOnline={Boolean(p.is_online)}
                        darkMode={darkMode}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{p.name}</p>
                        <p className={`truncate text-[10px] ${mutedCls}`}>
                          {roleLabel(p.role, p.worker_category_name)}
                        </p>
                      </div>
                    </div>
                    {p.participant_role === 'admin' && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-500 shrink-0">
                        <CheckCircle2 className="h-2.5 w-2.5" /> Lead
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
