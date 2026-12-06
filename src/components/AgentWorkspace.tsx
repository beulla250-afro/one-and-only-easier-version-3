import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Camera,
  CheckCheck,
  ChevronLeft,
  Clock,
  FileSpreadsheet,
  Globe,
  MessageSquare,
  Moon,
  Settings,
  Sliders,
  Sun,
  Wallet,
  Wrench,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { realtimeClient } from '../lib/ws';
import { AfroCubAiPanel } from './AfroCubAiPanel';
import { AiManagementPanel } from './AiManagementPanel';
import { BalanceDuePanel } from './BalanceDuePanel';
import { ChatPanel } from './ChatPanel';
import { ClientSettingsPanel } from './ClientSettingsPanel';
import { CompanyLogo } from './CompanyLogo';
import { ContractorsPanel } from './ContractorsPanel';
import { ManagerAnalyticsPanel } from './ManagerAnalyticsPanel';
import { ManagerWebsiteStudio } from './ManagerWebsiteStudio';
import { OtherServicesPanel } from './OtherServicesPanel';
import { ReportsPanel } from './ReportsPanel';
import { TodayAndSearchPanel } from './TodayAndSearchPanel';
import { UndeliveredPhotosPanel } from './UndeliveredPhotosPanel';
import { UserAccountMenu } from './UserAccountMenu';
import { UserAvatar } from './UserAvatar';
import { UserProfileModal, type ProfileModalTarget } from './UserProfileModal';
import type {
  AgentPermissionSet,
  CatalogItem,
  ChatThread,
  CompanyInfo,
  Language,
  NotificationItem,
  PromotionItem,
  StaffMember,
  UserProfile,
} from '../types';

interface AgentWorkspaceProps {
  user: UserProfile;
  company: CompanyInfo | null;
  catalog: CatalogItem[];
  promotions: PromotionItem[];
  lang: Language;
  onLangChange: (lang: Language) => void;
  onUserUpdated: (user: UserProfile) => void;
  onSwitchProfile?: (user: UserProfile, token: string) => void;
  onCompanyUpdated: (company: CompanyInfo) => void;
  onStorefrontReload: () => Promise<void>;
  onNavigateHome: () => void;
  onLogout: () => void;
}

type AgentTabKey =
  | 'today'
  | 'chats'
  | 'photos'
  | 'balances'
  | 'other_services'
  | 'contractors'
  | 'reports'
  | 'analytics'
  | 'ai'
  | 'website'
  | 'ai_manage'
  | 'notifications'
  | 'settings';

export const AgentWorkspace: React.FC<AgentWorkspaceProps> = ({
  user,
  company,
  catalog,
  promotions,
  lang,
  onLangChange,
  onUserUpdated,
  onSwitchProfile,
  onCompanyUpdated,
  onStorefrontReload,
  onNavigateHome,
  onLogout,
}) => {
  const [permissions, setPermissions] = useState<AgentPermissionSet | null | undefined>(user.agent_permissions);
  const [permBanner, setPermBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AgentTabKey>('today');
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifCategory, setNotifCategory] = useState<string>('all');
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => realtimeClient.getOnlineUserIds());
  const [profileTarget, setProfileTarget] = useState<ProfileModalTarget | null>(null);
  const darkMode = (user.theme_preference || 'dark') === 'dark';

  const loadWorkspaceMeta = useCallback(async () => {
    try {
      const [permRes, notifRes] = await Promise.all([
        apiRequest<{ permissions: AgentPermissionSet }>('/api/agent/me/permissions'),
        apiRequest<{ notifications: NotificationItem[] }>('/api/notifications'),
      ]);
      if (permRes.permissions) {
        setPermissions(permRes.permissions);
      }
      setNotifications(notifRes.notifications || []);
    } catch {
      // ignore transient fetch errors
    }
    apiRequest<{ staff: StaffMember[] }>('/api/workmates/directory')
      .then((res) => setStaff(res.staff || []))
      .catch(() => {});
    apiRequest<{ chats: ChatThread[] }>('/api/chats')
      .then((res) => {
        const list = res.chats || [];
        setChats(list);
        if (list.length > 0) {
          setSelectedChatId((prev) => prev || list[0].id);
        }
      })
      .catch(() => {});
  }, [user.id]);

  useEffect(() => {
    loadWorkspaceMeta();
    return realtimeClient.subscribePresence((ids) => setOnlineIds(ids));
  }, [loadWorkspaceMeta]);

  useEffect(() => {
    const unsub = realtimeClient.subscribe((ev) => {
      if (ev.type === 'agent:permissions_updated') {
        const payload = ev as { permissions?: AgentPermissionSet; payload?: { permissions?: AgentPermissionSet } };
        const nextPerm = payload.permissions || payload.payload?.permissions;
        if (nextPerm) {
          setPermissions(nextPerm);
          onUserUpdated({ ...user, agent_permissions: nextPerm });
          setPermBanner('Your Agent workspace permissions were updated by the Manager.');
        }
      } else if (
        ev.type === 'notification:new' ||
        ev.type === 'message:new' ||
        ev.type === 'chat:created' ||
        ev.type === 'chat:read'
      ) {
        loadWorkspaceMeta();
      }
    });
    return unsub;
  }, [user, onUserUpdated, loadWorkspaceMeta]);

  const mods = permissions?.modules;
  const canUseAfroCubAi = Boolean(mods?.afro_cub_ai?.enabled || mods?.ai_management?.enabled);

  const navItems = useMemo(() => {
    const items: Array<{ key: AgentTabKey; label: string; icon: React.ElementType; badge?: number }> = [
      { key: 'today', label: 'Today & Search', icon: Clock },
    ];
    if (mods?.customer_management?.enabled || mods?.job_card_management?.enabled) {
      items.push({ key: 'chats', label: `Chats (${chats.length})`, icon: MessageSquare });
    }
    if (mods?.studio_management?.enabled) {
      items.push({ key: 'photos', label: 'Undelivered Photos', icon: Camera });
    }
    if (mods?.financial_management?.enabled) {
      items.push({ key: 'balances', label: 'Balance Due', icon: Wallet });
      items.push({ key: 'other_services', label: 'Other Services', icon: Wrench });
    }
    if (mods?.contractor_management?.enabled || mods?.financial_management?.enabled || mods?.employee_management?.enabled) {
      items.push({ key: 'contractors', label: 'Contractors', icon: Briefcase });
    }
    if (mods?.reporting?.enabled) {
      items.push({ key: 'reports', label: 'Daily Reports', icon: FileSpreadsheet });
      items.push({ key: 'analytics', label: 'Analytics', icon: BarChart3 });
    }
    if (canUseAfroCubAi) {
      items.push({ key: 'ai', label: 'Afro_cub AI', icon: Bot });
    }
    if (mods?.website_management?.enabled) {
      items.push({ key: 'website', label: 'Website Studio', icon: Globe });
    }
    if (mods?.ai_management?.enabled) {
      items.push({ key: 'ai_manage', label: 'AI Management', icon: Sliders });
    }
    const unreadCount = notifications.filter((n) => n.is_read === 0).length;
    items.push({ key: 'notifications', label: 'Notifications', icon: Bell, badge: unreadCount || undefined });
    items.push({ key: 'settings', label: 'Account Settings', icon: Settings });
    return items;
  }, [mods, canUseAfroCubAi, notifications, chats.length]);

  useEffect(() => {
    if (!navItems.some((i) => i.key === activeTab)) {
      setActiveTab('today');
    }
  }, [navItems, activeTab]);

  const handleToggleTheme = async (nextDarkParam?: boolean) => {
    const nextTheme = typeof nextDarkParam === 'boolean' ? (nextDarkParam ? 'dark' : 'light') : darkMode ? 'light' : 'dark';
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({ themePreference: nextTheme }),
      });
      onUserUpdated(res.user);
    } catch {
      onUserUpdated({ ...user, theme_preference: nextTheme });
    }
  };

  const markSingleNotifRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' }).catch(() => {});
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
  };

  const markAllNotifsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
  };

  const openChatThread = (chatId: string) => {
    setSelectedChatId(chatId);
    if (mods?.customer_management?.enabled || mods?.job_card_management?.enabled) {
      setActiveTab('chats');
      setMobileShowChat(true);
    }
  };

  const handleOpenDirectRecipient = async (recipientId: string) => {
    const res = await apiRequest<{ chat: ChatThread }>('/api/chats/open-direct', {
      method: 'POST',
      body: JSON.stringify({ recipientId }),
    });
    await loadWorkspaceMeta();
    setSelectedChatId(res.chat.id);
    setActiveTab('chats');
    setMobileShowChat(true);
  };

  const activeChat = chats.find((c) => c.id === selectedChatId) || chats[0] || null;

  const filteredNotifs = useMemo(() => {
    if (notifCategory === 'all') return notifications;
    return notifications.filter((n) => (n.kind || '').includes(notifCategory) || n.category === notifCategory);
  }, [notifications, notifCategory]);

  const isChatViewport = activeTab === 'chats';
  const shellCls = isChatViewport
    ? darkMode
      ? 'h-[100dvh] flex flex-col overflow-hidden bg-[#0B0D11] text-white'
      : 'h-[100dvh] flex flex-col overflow-hidden bg-[#F5F4F0] text-[#111315]'
    : darkMode
    ? 'min-h-screen flex flex-col bg-[#0B0D11] text-white'
    : 'min-h-screen flex flex-col bg-[#F5F4F0] text-[#111315]';
  const sidebarCls = darkMode
    ? 'border-b lg:border-b-0 lg:border-r border-white/10 bg-[#111318]'
    : 'border-b lg:border-b-0 lg:border-r border-stone-200 bg-white';

  return (
    <div className={shellCls}>
      {/* Top Bar */}
      <header className={`shrink-0 sticky top-0 z-30 border-b px-4 py-2.5 backdrop-blur-md ${darkMode ? 'border-white/10 bg-[#0B0D11]/95' : 'border-stone-200 bg-white/95'}`}>
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <CompanyLogo darkBackground={darkMode} onClick={onNavigateHome} />
            <div className="hidden sm:block">
              <div className="flex items-center gap-2">
                <span className="font-display text-xs font-bold uppercase tracking-wider text-[#2EA5AF]">
                  Agent Portal
                </span>
                <span className="rounded bg-[#2EA5AF]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#2EA5AF]">
                  Dept: {permissions?.assigned_department || 'all'}
                </span>
              </div>
              <p className="text-[11px] text-stone-400">
                Permission-scoped operational workspace · {company?.name || 'ONE AND ONLY DESIGNERS GROUP LTD'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onLangChange(lang === 'en' ? 'rw' : 'en')}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-mono font-semibold cursor-pointer ${
                darkMode ? 'border-white/15 hover:bg-white/10' : 'border-stone-300 hover:bg-stone-100'
              }`}
            >
              {lang.toUpperCase()}
            </button>
            <button
              type="button"
              onClick={() => handleToggleTheme()}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className={`rounded-lg border p-1.5 cursor-pointer ${
                darkMode ? 'border-white/15 hover:bg-white/10' : 'border-stone-300 hover:bg-stone-100'
              }`}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4 text-stone-700" />}
            </button>
            <UserAccountMenu
              user={user}
              lang={lang}
              darkMode={darkMode}
              onChangeLang={onLangChange}
              onToggleTheme={(nextDark) => {
                handleToggleTheme(nextDark).catch(() => {});
              }}
              onUserUpdated={onUserUpdated}
              onSwitchProfile={onSwitchProfile}
              onLogout={onLogout}
            />
          </div>
        </div>
      </header>

      {permBanner && (
        <div className="shrink-0 mx-auto mt-2 w-full max-w-[1560px] px-4">
          <div className="flex items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
            <span>{permBanner}</span>
            <button type="button" onClick={() => setPermBanner(null)} className="underline cursor-pointer">
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className={`mx-auto w-full max-w-[1560px] ${isChatViewport ? 'flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-12' : 'grid grid-cols-1 lg:grid-cols-12 flex-1'}`}>
        {/* Sidebar */}
        <aside className={`lg:col-span-3 xl:col-span-2 p-3 ${isChatViewport ? 'shrink-0 lg:overflow-y-auto' : ''} ${sidebarCls}`}>
          <nav className="flex flex-row lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`flex items-center justify-between gap-2 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#2EA5AF] text-[#081014] font-semibold'
                      : darkMode
                      ? 'text-stone-300 hover:bg-white/5'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Icon className="h-4 w-4 shrink-0" />
                    {item.label}
                  </span>
                  {item.badge ? (
                    <span className="rounded-full bg-red-500 px-1.5 py-0.5 font-mono text-[10px] text-white">
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Content */}
        <main className={isChatViewport ? 'lg:col-span-9 xl:col-span-10 flex-1 min-h-0 flex flex-col p-3 sm:p-4' : 'lg:col-span-9 xl:col-span-10 p-4 sm:p-6'}>
          {activeTab === 'today' && (
            <TodayAndSearchPanel
              user={user}
              darkMode={darkMode}
              onNavigateTab={(t) => setActiveTab(t as AgentTabKey)}
              onOpenChat={openChatThread}
            />
          )}

          {activeTab === 'chats' && (
            <div className="flex flex-1 min-h-0 flex-col lg:grid lg:grid-cols-12 lg:gap-5">
              <div
                className={`${
                  mobileShowChat ? 'hidden lg:flex' : 'flex'
                } flex-1 min-h-0 flex-col rounded-2xl border p-4 lg:col-span-4 overflow-hidden ${
                  darkMode ? 'border-white/10 bg-[#14161B]' : 'border-stone-200 bg-white'
                }`}
              >
                <h2 className="shrink-0 font-display text-sm font-semibold pb-2.5">Conversations ({chats.length})</h2>
                <div className="flex-1 min-h-0 space-y-1.5 overflow-y-auto pr-0.5">
                  {chats.length === 0 ? (
                    <p className="py-6 text-center text-xs text-stone-400">No conversations accessible yet.</p>
                  ) : (
                    chats.map((c) => {
                      const online = c.client_id ? onlineIds.has(c.client_id) : false;
                      return (
                        <div
                          key={c.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            setSelectedChatId(c.id);
                            setMobileShowChat(true);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedChatId(c.id);
                              setMobileShowChat(true);
                            }
                          }}
                          className={`flex items-center gap-3 w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                            activeChat?.id === c.id
                              ? 'border-[#2EA5AF] bg-[#2EA5AF]/15 font-semibold'
                              : darkMode
                              ? 'border-white/10 bg-[#0D0F13] text-stone-200 hover:bg-white/5'
                              : 'border-stone-200 bg-stone-50 text-stone-800 hover:bg-stone-100'
                          }`}
                        >
                          <UserAvatar
                            src={c.client_avatar_url || c.item_image_url}
                            name={c.title}
                            isGroup={c.chat_type === 'workmate' && !c.client_id}
                            showPresence={Boolean(c.client_id)}
                            isOnline={online}
                            size="sm"
                            darkMode={darkMode}
                            onClick={() =>
                              setProfileTarget(
                                c.client_id
                                  ? {
                                      userId: c.client_id,
                                      fallbackName: c.client_name || c.title,
                                      fallbackRole: 'client',
                                      fallbackAvatarUrl: c.client_avatar_url,
                                    }
                                  : { chatId: c.id, fallbackName: c.title }
                              )
                            }
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-xs font-semibold">{c.title}</span>
                              {(c.unread_count || 0) > 0 && (
                                <span className="rounded-full bg-[#2EA5AF] px-1.5 py-0.5 text-[10px] font-mono text-[#081014] shrink-0">
                                  {c.unread_count}
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-stone-400">
                              {c.last_message_preview || c.chat_type}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div
                className={`${
                  !mobileShowChat ? 'hidden lg:flex' : 'flex'
                } flex-1 min-h-0 flex-col lg:col-span-8`}
              >
                <div className="mb-2 flex items-center justify-between lg:hidden shrink-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                      darkMode ? 'border-white/15 bg-white/[0.04] text-stone-200' : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    All Conversations
                  </button>
                </div>
                <div className="flex-1 min-h-0 flex flex-col">
                  <ChatPanel
                    chat={activeChat}
                    user={user}
                    company={company}
                    darkMode={darkMode}
                    canUseAfroCubAi={canUseAfroCubAi}
                    onUserUpdated={onUserUpdated}
                    onOpenJobChat={openChatThread}
                    onOpenDirectChatWithUser={handleOpenDirectRecipient}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'photos' && mods?.studio_management?.enabled && (
            <UndeliveredPhotosPanel user={user} darkMode={darkMode} onOpenChat={openChatThread} />
          )}

          {activeTab === 'balances' && mods?.financial_management?.enabled && (
            <BalanceDuePanel user={user} company={company} darkMode={darkMode} onOpenChat={openChatThread} />
          )}

          {activeTab === 'other_services' && mods?.financial_management?.enabled && (
            <OtherServicesPanel
              user={user}
              darkMode={darkMode}
              canCreate={Boolean(mods.financial_management.actions?.create)}
              canRecordPayment={Boolean(mods.financial_management.actions?.record_payment)}
            />
          )}

          {activeTab === 'contractors' && (mods?.contractor_management?.enabled || mods?.financial_management?.enabled || mods?.employee_management?.enabled) && (
            <ContractorsPanel
              user={user}
              company={company}
              darkMode={darkMode}
              canRecordPayment={Boolean(mods?.contractor_management?.actions?.record_payment || mods?.financial_management?.actions?.record_payment)}
            />
          )}

          {activeTab === 'reports' && mods?.reporting?.enabled && (
            <ReportsPanel user={user} company={company} workers={staff} darkMode={darkMode} accent="teal" />
          )}

          {activeTab === 'analytics' && mods?.reporting?.enabled && (
            <ManagerAnalyticsPanel
              workers={staff}
              darkMode={darkMode}
              onInspectWorker={() => setActiveTab('reports')}
            />
          )}

          {activeTab === 'ai' && canUseAfroCubAi && (
            <AfroCubAiPanel user={user} darkMode={darkMode} />
          )}

          {activeTab === 'website' && mods?.website_management?.enabled && (
            <ManagerWebsiteStudio
              company={company}
              catalog={catalog}
              promotionsList={promotions}
              onCompanyUpdated={onCompanyUpdated}
              onWebsiteUpdated={onStorefrontReload}
              onReload={onStorefrontReload}
            />
          )}

          {activeTab === 'ai_manage' && mods?.ai_management?.enabled && <AiManagementPanel />}

          {activeTab === 'notifications' && (
            <div className={`rounded-2xl border p-5 space-y-4 ${darkMode ? 'border-white/10 bg-[#14161B]' : 'border-stone-200 bg-white'}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-base font-semibold flex items-center gap-2">
                  <Bell className="h-4 w-4 text-[#2EA5AF]" />
                  Notifications ({notifications.filter((n) => n.is_read === 0).length} unread)
                </h2>
                <div className="flex items-center gap-2">
                  <select
                    value={notifCategory}
                    onChange={(e) => setNotifCategory(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs ${darkMode ? 'border-white/15 bg-[#0D0F13] text-white' : 'border-stone-300 bg-white'}`}
                  >
                    <option value="all">All Categories</option>
                    <option value="photo">Photo Tasks</option>
                    <option value="job">Job Cards</option>
                    <option value="reminder">Deadlines &amp; Reminders</option>
                    <option value="payment">Payments</option>
                  </select>
                  <button
                    type="button"
                    onClick={markAllNotifsRead}
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs cursor-pointer ${
                      darkMode ? 'border-white/15 hover:bg-white/10' : 'border-stone-300 hover:bg-stone-100'
                    }`}
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    Mark All Read
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {filteredNotifs.length === 0 ? (
                  <p className="text-xs text-stone-400">No notifications in this category.</p>
                ) : (
                  filteredNotifs.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (n.is_read === 0) markSingleNotifRead(n.id);
                        if (n.link_chat_id) openChatThread(n.link_chat_id);
                      }}
                      className={`rounded-xl border p-3.5 text-xs cursor-pointer transition-colors ${
                        n.is_read === 0
                          ? darkMode
                            ? 'border-[#2EA5AF]/40 bg-[#2EA5AF]/10'
                            : 'border-[#2EA5AF]/50 bg-[#2EA5AF]/5'
                          : darkMode
                          ? 'border-white/10 bg-[#0D0F13]'
                          : 'border-stone-200 bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{n.title}</span>
                        <span className="font-mono text-[10px] text-stone-400">
                          {new Date(n.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1 text-stone-400">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <ClientSettingsPanel
              user={user}
              lang={lang}
              darkMode={darkMode}
              onChangeLang={onLangChange}
              onUserUpdated={onUserUpdated}
            />
          )}
        </main>
      </div>

      <UserProfileModal
        target={profileTarget}
        viewerRole={user.role}
        darkMode={darkMode}
        onClose={() => setProfileTarget(null)}
        onOpenChatWithUser={(uid) => handleOpenDirectRecipient(uid).catch(() => {})}
        onOpenExistingChat={openChatThread}
      />
    </div>
  );
};
