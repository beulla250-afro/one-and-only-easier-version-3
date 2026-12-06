import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  Bot,
  Briefcase,
  CalendarClock,
  Camera,
  ChevronLeft,
  FileBarChart2,
  HardHat,
  Home,
  Image as ImageIcon,
  Layers,
  MessageSquare,
  Plus,
  Search,
  Send,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { normalizePhoneClient } from '../lib/phone';
import { realtimeClient } from '../lib/ws';
import type {
  CatalogItem,
  ChatThread,
  CompanyInfo,
  JobCard,
  JobStatus,
  NotificationItem,
  RecipientOption,
  StaffMember,
  UserProfile,
} from '../types';
import { AfroCubAiPanel, type ExtractedJobCardDraft } from './AfroCubAiPanel';
import { BalanceDuePanel } from './BalanceDuePanel';
import { ChatPanel } from './ChatPanel';
import { CompanyLogo } from './CompanyLogo';
import { ContractorsPanel } from './ContractorsPanel';
import { FieldPanel } from './FieldPanel';
import { JobCardBadge } from './JobCardBadge';
import { JobCardModal } from './JobCardModal';
import { OtherServicesPanel } from './OtherServicesPanel';
import { PaymentModal } from './PaymentModal';
import { ReportsPanel } from './ReportsPanel';
import { SmartRecipientModal } from './SmartRecipientModal';
import { TodayAndSearchPanel } from './TodayAndSearchPanel';
import { UndeliveredPhotosPanel } from './UndeliveredPhotosPanel';
import { UserAccountMenu } from './UserAccountMenu';
import { UserAvatar } from './UserAvatar';
import { UserProfileModal, type ProfileModalTarget } from './UserProfileModal';

interface ReceptionWorkspaceProps {
  user: UserProfile;
  company: CompanyInfo | null;
  catalog: CatalogItem[];
  onUserUpdated?: (user: UserProfile) => void;
  onSwitchProfile?: (user: UserProfile, token: string) => void;
  onBackToStorefront: () => void;
  onLogout: () => void;
}

export const ReceptionWorkspace: React.FC<ReceptionWorkspaceProps> = ({
  user,
  company,
  catalog,
  onUserUpdated,
  onSwitchProfile,
  onBackToStorefront,
  onLogout,
}) => {
  const [mainTab, setMainTab] = useState<
    | 'dashboard'
    | 'today'
    | 'chats'
    | 'jobs'
    | 'photos'
    | 'balances'
    | 'other_services'
    | 'contractors'
    | 'field'
    | 'report'
    | 'ai'
    | 'notifications'
  >('dashboard');
  const [chatSubTab, setChatSubTab] = useState<'clients' | 'workmates'>('clients');
  const [chats, setChats] = useState<ChatThread[]>([]);
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [workers, setWorkers] = useState<StaffMember[]>([]);
  const [workmatesList, setWorkmatesList] = useState<StaffMember[]>([]);
  const [recipients, setRecipients] = useState<RecipientOption[]>([]);
  const [recipientFilter, setRecipientFilter] = useState<'all' | 'clients' | 'staff'>('all');
  const [recipientQuery, setRecipientQuery] = useState('');
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifCategory, setNotifCategory] = useState<'all' | 'messages' | 'jobs' | 'studio' | 'payments'>('all');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(() => realtimeClient.getOnlineUserIds());

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [jobFilter, setJobFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'completed'>('all');
  const [quickPrompt, setQuickPrompt] = useState('');
  const [smartSendOpen, setSmartSendOpen] = useState(false);
  const [profileTarget, setProfileTarget] = useState<ProfileModalTarget | null>(null);

  const [showJobModal, setShowJobModal] = useState(false);
  const [draftForJobModal, setDraftForJobModal] = useState<ExtractedJobCardDraft | null>(null);
  const [showWalkInModal, setShowWalkInModal] = useState(false);
  const [showWorkmateModal, setShowWorkmateModal] = useState(false);
  const [paymentJob, setPaymentJob] = useState<JobCard | null>(null);

  // Walk-in form
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInItemId, setWalkInItemId] = useState('');
  const [walkInNotes, setWalkInNotes] = useState('');
  const [walkInError, setWalkInError] = useState<string | null>(null);

  // New workmate thread form
  const [workmateTitle, setWorkmateTitle] = useState('');
  const [workmatePeerId, setWorkmatePeerId] = useState('');

  const loadAll = async () => {
    const [chatRes, jobRes, workerRes, dirRes, notifRes, recipRes] = await Promise.all([
      apiRequest<{ chats: ChatThread[] }>('/api/chats'),
      apiRequest<{ jobs: JobCard[] }>('/api/jobs'),
      apiRequest<{ workers: StaffMember[] }>('/api/workers'),
      apiRequest<{ staff: StaffMember[] }>('/api/workmates/directory').catch(() => ({ staff: [] })),
      apiRequest<{ notifications: NotificationItem[] }>('/api/notifications'),
      apiRequest<{ recipients: RecipientOption[] }>('/api/recipients').catch(() => ({ recipients: [] })),
    ]);
    setChats(chatRes.chats);
    setJobs(jobRes.jobs);
    setWorkers(workerRes.workers);
    setWorkmatesList(dirRes.staff?.length ? dirRes.staff : workerRes.workers);
    setNotifications(notifRes.notifications);
    setRecipients(recipRes.recipients || []);
  };

  useEffect(() => {
    loadAll().catch(() => {});
    return realtimeClient.subscribePresence((ids) => setOnlineIds(ids));
  }, []);

  useEffect(() => {
    const unsub = realtimeClient.subscribe((evt) => {
      if (
        evt.type === 'chat:created' ||
        evt.type === 'job:created' ||
        evt.type === 'job:updated' ||
        evt.type === 'payment:verified' ||
        evt.type === 'worker:availability' ||
        evt.type === 'notification:new' ||
        evt.type === 'message:new' ||
        evt.type === 'chat:read'
      ) {
        loadAll().catch(() => {});
      }
    });
    return unsub;
  }, []);

  const clientChats = chats.filter((c) => c.chat_type === 'client_reception');
  const workmateChats = chats.filter((c) => c.chat_type === 'workmate');
  const visibleChats = (chatSubTab === 'clients' ? clientChats : workmateChats).filter(
    (c) => !searchQuery.trim() || c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );
  const filteredJobs = jobs.filter((j) => {
    const matchesSearch =
      !searchQuery.trim() ||
      j.job_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      j.client_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      j.job_title.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (jobFilter === 'pending')
      return ['Quoted', 'Assigned', 'In progress', 'Client review', 'Awaiting Approval', 'Needs Corrections'].includes(
        j.status
      );
    if (jobFilter === 'approved') return j.status === 'Paid' || j.status === 'Approved';
    if (jobFilter === 'rejected') return j.status === 'Rejected';
    if (jobFilter === 'completed') return j.status === 'Finished' || j.status === 'Printed' || j.status === 'Delivered';
    return true;
  });
  const activeChat = chats.find((c) => c.id === activeChatId) || visibleChats[0] || chats[0] || null;
  const unreadCount = notifications.filter((n) => n.is_read === 0).length;

  const filteredRecipients = useMemo(() => {
    const q = recipientQuery.trim().toLowerCase();
    return recipients.filter((r) => {
      if (recipientFilter === 'clients' && r.role !== 'client') return false;
      if (recipientFilter === 'staff' && r.role === 'client') return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.phone || '').toLowerCase().includes(q) ||
        (r.worker_category_name || r.role).toLowerCase().includes(q)
      );
    });
  }, [recipients, recipientFilter, recipientQuery]);

  const handleOpenDirectRecipient = async (recipientId: string) => {
    const res = await apiRequest<{ chat: ChatThread }>('/api/chats/open-direct', {
      method: 'POST',
      body: JSON.stringify({ recipientId }),
    });
    await loadAll();
    setMainTab('chats');
    setChatSubTab(res.chat.chat_type === 'workmate' ? 'workmates' : 'clients');
    setActiveChatId(res.chat.id);
    setMobileShowChat(true);
  };

  const handleCreateWalkIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setWalkInError(null);
    let phoneToSend = walkInPhone.trim();
    if (phoneToSend) {
      const check = normalizePhoneClient(phoneToSend);
      if (!check.valid || !check.normalized) {
        setWalkInError(check.error || 'Use a valid Rwanda phone such as +250 788 123 456.');
        return;
      }
      phoneToSend = check.normalized;
    }
    try {
      const res = await apiRequest<{ chat: ChatThread }>('/api/clients/walkin', {
        method: 'POST',
        body: JSON.stringify({
          name: walkInName.trim(),
          phone: phoneToSend,
          itemId: walkInItemId || null,
          notes: walkInNotes,
        }),
      });
      setShowWalkInModal(false);
      setWalkInName('');
      setWalkInPhone('');
      setWalkInItemId('');
      setWalkInNotes('');
      await loadAll();
      setMainTab('chats');
      setChatSubTab('clients');
      setActiveChatId(res.chat.id);
      setMobileShowChat(true);
    } catch (err) {
      setWalkInError(err instanceof Error ? err.message : 'Unable to register walk-in.');
    }
  };

  const handleCreateWorkmateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ chat: ChatThread }>('/api/chats/workmate', {
      method: 'POST',
      body: JSON.stringify({ title: workmateTitle, targetUserId: workmatePeerId || undefined }),
    });
    setShowWorkmateModal(false);
    setWorkmateTitle('');
    setWorkmatePeerId('');
    await loadAll();
    setMainTab('chats');
    setChatSubTab('workmates');
    setActiveChatId(res.chat.id);
    setMobileShowChat(true);
  };

  const handleQuickSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickPrompt.trim()) {
      setSmartSendOpen(true);
      return;
    }
    setMainTab('chats');
  };

  const handleTickFinished = async (jobId: string) => {
    await apiRequest(`/api/jobs/${jobId}/tick-finished`, { method: 'POST' });
    await loadAll();
  };

  const handleReviewJob = async (
    jobId: string,
    decision: 'approve' | 'request_corrections' | 'deliver',
    reviewNotes?: string
  ) => {
    await apiRequest(`/api/jobs/${jobId}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, reviewNotes }),
    });
    await loadAll();
  };

  const handleUpdateJobStatus = async (
    jobId: string,
    status: JobStatus,
    extra?: Record<string, unknown>
  ) => {
    await apiRequest(`/api/jobs/${jobId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...extra }),
    });
    await loadAll();
  };

  const handleSendUrgent = async (jobId: string) => {
    await apiRequest(`/api/jobs/${jobId}/remind`, { method: 'POST' });
    await loadAll();
  };

  const handleMarkNotificationsRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    await loadAll();
  };

  return (
    <div
      className={`${
        mainTab === 'chats' ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
      } bg-[#0D0F13] text-stone-100 flex flex-col lg:flex-row pb-16 lg:pb-0`}
    >
      {/* Left Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col justify-between border-r border-white/[0.08] bg-[#12141B] p-4 overflow-y-auto">
        <div className="space-y-5">
          {/* Brand + Search */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <CompanyLogo
                className="h-8 w-auto"
                darkBackground
                onClick={onBackToStorefront}
                ariaLabel="Return to home page"
              />
              <span className="font-display text-xs font-semibold text-white truncate">
                {company?.name || 'ONE AND ONLY DESIGNERS GROUP LTD'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search chats"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-white/5 hover:text-white cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          {searchOpen && (
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter conversations..."
              className="w-full rounded-lg border border-white/10 bg-[#0D0F13] px-3 py-1.5 text-xs text-white placeholder:text-stone-500 focus:border-[#2EA5AF] focus:outline-none"
            />
          )}

          {/* Highlighted New Chat Button */}
          <button
            type="button"
            onClick={() => setShowWalkInModal(true)}
            className="flex w-full items-center gap-2.5 rounded-xl border border-white/15 bg-gradient-to-r from-[#242B35] to-[#191D26] px-3.5 py-2.5 text-xs font-medium text-white hover:border-white/25 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4 text-[#7BD7DF]" />
            New Walk-In Chat
          </button>

          {/* WORKSPACE Section */}
          <div>
            <p className="px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-500">
              Features
            </p>
            <nav className="mt-2 space-y-0.5">
              {(
                [
                  ['dashboard', 'Dashboard', Home],
                  ['today', 'Today & Search', CalendarClock],
                  ['chats', `Chats (${chats.length})`, MessageSquare],
                  ['jobs', `Job Cards (${jobs.length})`, Briefcase],
                  ['photos', 'Undelivered Photos', ImageIcon],
                  ['balances', 'Balance Due', Wallet],
                  ['other_services', 'Other Services', Layers],
                  ['contractors', 'Contractors', HardHat],
                  ['field', 'Field Reports', Camera],
                  ['report', 'Daily Reports', FileBarChart2],
                  ['ai', 'Afro_cub AI', Bot],
                  ['notifications', `Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`, Bell],
                ] as ReadonlyArray<readonly [typeof mainTab, string, React.ComponentType<{ className?: string }>]>
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMainTab(key)}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    mainTab === key
                      ? 'bg-white/[0.08] text-white'
                      : 'text-stone-400 hover:bg-white/[0.04] hover:text-stone-100'
                  }`}
                >
                  <Icon className={`h-4 w-4 ${mainTab === key ? 'text-[#7BD7DF]' : ''}`} />
                  <span className="truncate">{label}</span>
                </button>
              ))}
            </nav>
          </div>

        </div>

        {/* Bottom Action Card (matching bottom sidebar card style) */}
        <div className="mt-5 rounded-2xl border border-white/10 bg-gradient-to-br from-[#19262E] via-[#151A22] to-[#111319] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Users className="h-4 w-4 text-[#7BD7DF]" />
            <span>Reception Desk</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-stone-400">
            Focus: <span className="capitalize text-stone-200">{user.desk_focus || 'Studio & Design'}</span>. Assign cards to available staff.
          </p>
          <button
            type="button"
            onClick={() => setShowJobModal(true)}
            className="mt-3 w-full rounded-lg bg-white py-2 text-xs font-semibold text-[#0D0F13] hover:bg-stone-200 transition-colors cursor-pointer"
          >
            + Create Job Card
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`relative flex-1 min-w-0 flex flex-col ${mainTab === 'chats' ? 'min-h-0' : ''}`}>
        {/* Top Atmospheric Teal Radial Mist */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_50%_0%,rgba(46,165,175,0.22),transparent_65%)]"
        />

        {/* Top Bar inside Main Panel */}
        <header className="shrink-0 relative z-10 flex items-center justify-between gap-4 px-5 py-3 sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <span className="rounded-full border border-white/10 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-stone-200 whitespace-nowrap truncate">
              Reception Desk · {user.desk_focus || 'All'}
            </span>
          </div>

          <nav className="flex items-center gap-5 text-xs text-stone-400">
            <button
              type="button"
              onClick={() => setMainTab('dashboard')}
              className={`hidden sm:inline hover:text-white cursor-pointer whitespace-nowrap ${
                mainTab === 'dashboard' ? 'text-white font-semibold' : ''
              }`}
            >
              Dashboard
            </button>
            <button
              type="button"
              onClick={() => setMainTab('report')}
              className={`hidden sm:inline hover:text-white cursor-pointer whitespace-nowrap ${
                mainTab === 'report' ? 'text-white font-semibold' : ''
              }`}
            >
              Reports
            </button>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="hidden sm:inline hover:text-white cursor-pointer whitespace-nowrap"
            >
              Public Site
            </button>
            <UserAccountMenu
              user={user}
              lang={user.preferred_language || 'en'}
              darkMode
              onChangeLang={(nextLang) => {
                apiRequest<{ user: UserProfile }>('/api/account/profile', {
                  method: 'PATCH',
                  body: JSON.stringify({ preferredLanguage: nextLang }),
                })
                  .then((r) => onUserUpdated?.(r.user))
                  .catch(() => {});
              }}
              onUserUpdated={(u) => onUserUpdated?.(u)}
              onSwitchProfile={onSwitchProfile}
              onLogout={onLogout}
            />
          </nav>
        </header>

        <main
          className={
            mainTab === 'chats'
              ? 'relative z-10 flex-1 min-h-0 flex flex-col px-3 pb-3 sm:px-6 sm:pb-4'
              : 'relative z-10 flex-1 px-5 pb-8 sm:px-8'
          }
        >
          {/* ============================================================== */}
          {/* VIEW 0: REFERENCE HERO DASHBOARD                                */}
          {/* ============================================================== */}
          {mainTab === 'dashboard' && (
            <div className="mx-auto flex max-w-3xl flex-col items-center pt-8 sm:pt-14 text-center">
              {/* Central Glowing Glass Orb */}
              <div
                aria-hidden="true"
                className="h-16 w-16 rounded-full bg-[radial-gradient(circle_at_30%_28%,#B8F5FA_0%,#3DB8C4_42%,#104B5A_75%,#09161D_100%)] shadow-[0_0_45px_rgba(46,165,175,0.45)] ring-1 ring-white/25"
              />
              <p className="mt-5 text-[11px] font-medium uppercase tracking-[0.22em] text-stone-400">
                Welcome Back
              </p>
              <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                Keep every studio order moving today
              </h1>

              {/* Central Quick Action Input Box */}
              <form
                onSubmit={handleQuickSend}
                className="mt-7 w-full rounded-2xl border border-white/10 bg-[#151821]/95 p-4 text-left shadow-xl"
              >
                <input
                  type="text"
                  value={quickPrompt}
                  onChange={(e) => setQuickPrompt(e.target.value)}
                  placeholder={
                    activeChat
                      ? `Write a quick message to ${activeChat.title} or open a workspace tool...`
                      : 'Open a client chat, create a job card, or record a walk-in...'
                  }
                  className="w-full bg-transparent text-sm text-white placeholder:text-stone-500 focus:outline-none"
                />

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowWalkInModal(true)}
                      title="Record Walk-In Client"
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-stone-300 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowJobModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-stone-200 hover:bg-white/10 cursor-pointer"
                    >
                      <Briefcase className="h-3.5 w-3.5 text-[#7BD7DF]" />
                      New Job Card
                    </button>
                    <button
                      type="button"
                      onClick={() => setMainTab('report')}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-stone-200 hover:bg-white/10 cursor-pointer"
                    >
                      <FileBarChart2 className="h-3.5 w-3.5 text-[#7BD7DF]" />
                      Daily Reports
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowWorkmateModal(true)}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-stone-300 hover:bg-white/10 cursor-pointer"
                    >
                      Staff Chat
                    </button>
                    <button
                      type="submit"
                      aria-label="Send or open chats"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#0D0F13] hover:bg-stone-200 cursor-pointer"
                    >
                      <Send className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </form>

              {/* 3 Glass Bento Action Cards (matching bottom 3 cards in reference) */}
              <div className="mt-4 grid w-full grid-cols-1 gap-3.5 text-left sm:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setMainTab('chats')}
                  className="group rounded-2xl border border-white/10 bg-[#141720]/90 p-4 hover:border-[#2EA5AF]/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-stone-200">
                      <MessageSquare className="h-4 w-4" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-stone-500 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-semibold text-white">
                    Client & Staff Chats
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    {clientChats.length} client threads · {workmateChats.length} team channels active now.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMainTab('jobs')}
                  className="group rounded-2xl border border-white/10 bg-[#141720]/90 p-4 hover:border-[#2EA5AF]/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-stone-200">
                      <Briefcase className="h-4 w-4" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-stone-500 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-semibold text-white">
                    Manage Job Cards
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    Assign cards to designers or photographers and verify MoMo/Airtel payments.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setMainTab('report')}
                  className="group rounded-2xl border border-white/10 bg-[#141720]/90 p-4 hover:border-[#2EA5AF]/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-stone-200">
                      <FileBarChart2 className="h-4 w-4" />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-stone-500 group-hover:text-white transition-colors" />
                  </div>
                  <h3 className="mt-4 font-display text-sm font-semibold text-white">
                    Daily PDF Reports
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-stone-400">
                    Reconcile Studio and Design intake and export PDFs for the accountant.
                  </p>
                </button>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 0B: TODAY & GLOBAL SEARCH                                 */}
          {/* ============================================================== */}
          {mainTab === 'today' && (
            <div className="mt-2">
              <TodayAndSearchPanel
                user={user}
                darkMode
                onNavigateTab={(nextTab) => setMainTab(nextTab as typeof mainTab)}
                onOpenChat={(chatId) => {
                  setActiveChatId(chatId);
                  setMainTab('chats');
                }}
              />
            </div>
          )}
          {/* ============================================================== */}
          {/* VIEW 1: CHATS                                                  */}
          {/* ============================================================== */}
          {mainTab === 'chats' && (
            <div className="flex flex-1 min-h-0 flex-col lg:grid lg:grid-cols-12 lg:gap-5">
              <div
                className={`${
                  mobileShowChat ? 'hidden lg:flex' : 'flex'
                } flex-1 min-h-0 flex-col gap-3 lg:col-span-4`}
              >
                <div className="flex flex-1 min-h-[240px] flex-col rounded-2xl border border-white/10 bg-[#13161D] p-4 overflow-hidden">
                  <div className="shrink-0 grid grid-cols-2 gap-1 rounded-lg bg-[#0D0F13] p-1">
                    <button
                      type="button"
                      onClick={() => setChatSubTab('clients')}
                      className={`rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                        chatSubTab === 'clients' ? 'bg-[#2EA5AF] text-[#081214]' : 'text-stone-400'
                      }`}
                    >
                      Clients ({clientChats.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setChatSubTab('workmates')}
                      className={`rounded-md py-1.5 text-xs font-medium cursor-pointer ${
                        chatSubTab === 'workmates' ? 'bg-[#2EA5AF] text-[#081214]' : 'text-stone-400'
                      }`}
                    >
                      Workmates ({workmateChats.length})
                    </button>
                  </div>

                  <div className="shrink-0 mt-2.5 flex gap-2">
                    {chatSubTab === 'clients' ? (
                      <button
                        type="button"
                        onClick={() => setShowWalkInModal(true)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] py-2 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5 text-[#7BD7DF]" />
                        Record Walk-In Client
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowWorkmateModal(true)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] py-2 text-xs font-medium text-white hover:bg-white/10 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5 text-[#7BD7DF]" />
                        New Workmate Chat
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex-1 min-h-0 space-y-2 overflow-y-auto pr-0.5">
                    {visibleChats.length === 0 ? (
                      <p className="py-6 text-center text-xs text-stone-500">No conversations yet.</p>
                    ) : (
                      visibleChats.map((c) => {
                        const isOnline = c.client_id ? onlineIds.has(c.client_id) : false;
                        return (
                          <div
                            key={c.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              setActiveChatId(c.id);
                              setMobileShowChat(true);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setActiveChatId(c.id);
                                setMobileShowChat(true);
                              }
                            }}
                            className={`flex items-center gap-3 w-full rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                              activeChat?.id === c.id
                                ? 'border-[#2EA5AF] bg-[#2EA5AF]/15 text-white'
                                : 'border-white/10 bg-[#0D0F13] text-stone-200 hover:bg-white/[0.04]'
                            }`}
                          >
                            <UserAvatar
                              src={c.client_avatar_url || c.item_image_url}
                              name={c.title}
                              isGroup={c.chat_type === 'workmate' && !c.client_id}
                              showPresence={Boolean(c.client_id)}
                              isOnline={isOnline}
                              size="sm"
                              darkMode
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
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {(c.unread_count || 0) > 0 && (
                                    <span className="rounded-full bg-[#2EA5AF] px-1.5 py-0.5 text-[10px] font-mono font-bold text-[#081214]">
                                      {c.unread_count}
                                    </span>
                                  )}
                                  {c.is_walkin === 1 && (
                                    <span className="text-[10px] font-medium text-amber-300">Walk-In</span>
                                  )}
                                  {c.is_private_job === 1 && (
                                    <span className="text-[10px] font-medium text-[#7BD7DF]">Private Job</span>
                                  )}
                                </div>
                              </div>
                              <p className="mt-0.5 truncate text-[11px] text-stone-400">
                                {c.last_message_preview ||
                                  c.item_title_en ||
                                  (c.chat_type === 'workmate' ? 'Internal team channel' : 'Client chat')}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Compact Direct Recipient Directory */}
                <div className="shrink-0 max-h-48 flex flex-col rounded-2xl border border-white/10 bg-[#13161D] p-3.5 space-y-2 overflow-hidden">
                  <div className="shrink-0 flex items-center justify-between gap-2">
                    <h3 className="font-display text-xs font-semibold text-white">Direct Contact Lookup</h3>
                    <div className="flex items-center gap-1 text-[10px]">
                      {(
                        [
                          ['all', 'All'],
                          ['clients', 'Clients'],
                          ['staff', 'Staff'],
                        ] as const
                      ).map(([fKey, fLbl]) => (
                        <button
                          key={fKey}
                          type="button"
                          onClick={() => setRecipientFilter(fKey)}
                          className={`rounded px-1.5 py-0.5 cursor-pointer ${
                            recipientFilter === fKey ? 'bg-[#2EA5AF] text-[#081214] font-semibold' : 'text-stone-400 hover:text-white'
                          }`}
                        >
                          {fLbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="shrink-0 relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" />
                    <input
                      type="text"
                      value={recipientQuery}
                      onChange={(e) => setRecipientQuery(e.target.value)}
                      placeholder="Search any client or staff..."
                      className="w-full rounded-lg border border-white/10 bg-[#0D0F13] pl-8 pr-2.5 py-1.5 text-xs text-white placeholder:text-stone-500 focus:border-[#2EA5AF] focus:outline-none"
                    />
                  </div>
                  <div className="flex-1 min-h-0 space-y-1 overflow-y-auto text-xs pr-0.5">
                    {filteredRecipients.length === 0 ? (
                      <p className="py-2 text-center text-[11px] text-stone-500">No recipients found.</p>
                    ) : (
                      filteredRecipients.slice(0, 15).map((r) => {
                        const live = onlineIds.has(r.id) || r.is_online;
                        return (
                          <div
                            key={r.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => handleOpenDirectRecipient(r.id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleOpenDirectRecipient(r.id);
                              }
                            }}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/5 bg-[#0D0F13] px-2.5 py-1.5 text-left hover:border-[#2EA5AF]/50 cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <UserAvatar
                                src={r.avatar_url}
                                name={r.name}
                                size="xs"
                                showPresence
                                isOnline={live}
                                darkMode
                                onClick={() =>
                                  setProfileTarget({
                                    userId: r.id,
                                    fallbackName: r.name,
                                    fallbackRole: r.worker_category_name || r.role,
                                    fallbackAvatarUrl: r.avatar_url,
                                  })
                                }
                              />
                              <span className="truncate font-medium text-white">{r.name}</span>
                            </div>
                            <span className="text-[10px] text-stone-400 shrink-0">
                              {r.role === 'client' ? 'Customer' : r.worker_category_name || r.role}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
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
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-stone-200 cursor-pointer"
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
                    darkMode
                    onUserUpdated={onUserUpdated}
                    onOpenCreateJobCard={() => setShowJobModal(true)}
                    onOpenDirectChatWithUser={(uid) => handleOpenDirectRecipient(uid).catch(() => {})}
                    onOpenJobChat={(chatId) => {
                      setActiveChatId(chatId);
                      setMainTab('chats');
                      setChatSubTab('workmates');
                      setMobileShowChat(true);
                    }}
                    onTickFinished={handleTickFinished}
                    onReviewJob={handleReviewJob}
                    onUpdateJobStatus={handleUpdateJobStatus}
                    onSendUrgentReminder={handleSendUrgent}
                    onOpenPaymentModal={(job) => setPaymentJob(job)}
                    onCreateJobCardFromDraft={(d) => {
                      setDraftForJobModal(d);
                      setShowJobModal(true);
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2: JOB CARDS                                              */}
          {/* ============================================================== */}
          {mainTab === 'jobs' && (
            <div className="mt-2 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-white">
                  All Job Cards ({filteredJobs.length})
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#13161D] p-1 text-xs">
                    {(
                      [
                        ['all', 'All'],
                        ['pending', 'Pending'],
                        ['approved', 'Approved'],
                        ['rejected', 'Rejected'],
                        ['completed', 'Completed'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setJobFilter(key)}
                        className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                          jobFilter === key ? 'bg-[#2EA5AF] text-[#081214]' : 'text-stone-400 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowJobModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2EA5AF] px-4 py-2 text-xs font-semibold text-[#081214] hover:bg-[#3cb9c4] cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    New Job Card
                  </button>
                </div>
              </div>

              {filteredJobs.length === 0 ? (
                <div className="rounded-2xl border border-white/10 bg-[#13161D] p-8 text-center text-xs text-stone-400">
                  No job cards match the selected filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {filteredJobs.map((job) => (
                    <JobCardBadge
                      key={job.id}
                      job={job}
                      viewerRole={user.role}
                      darkMode
                      onTickFinished={handleTickFinished}
                      onReviewJob={handleReviewJob}
                      onUpdateStatus={handleUpdateJobStatus}
                      onSendUrgentReminder={handleSendUrgent}
                      onOpenPaymentModal={(j) => setPaymentJob(j)}
                      onOpenJobChat={(chatId) => {
                        setActiveChatId(chatId);
                        setMainTab('chats');
                        setChatSubTab('workmates');
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2B: UNDELIVERED STUDIO PHOTOS                             */}
          {/* ============================================================== */}
          {mainTab === 'photos' && (
            <div className="mt-2">
              <UndeliveredPhotosPanel
                user={user}
                darkMode
                onOpenChat={(chatId) => {
                  setActiveChatId(chatId);
                  setMainTab('chats');
                }}
              />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2C: UNIFIED BALANCE DUE TRACKER                           */}
          {/* ============================================================== */}
          {mainTab === 'balances' && (
            <div className="mt-2">
              <BalanceDuePanel
                user={user}
                company={company}
                darkMode
                onOpenChat={(chatId) => {
                  setActiveChatId(chatId);
                  setMainTab('chats');
                }}
              />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2D: OTHER SERVICES & OUTSOURCING                          */}
          {/* ============================================================== */}
          {mainTab === 'other_services' && (
            <div className="mt-2">
              <OtherServicesPanel user={user} darkMode />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2E: CONTRACTORS & SERVICE PROVIDERS                       */}
          {/* ============================================================== */}
          {mainTab === 'contractors' && (
            <div className="mt-2">
              <ContractorsPanel user={user} company={company} darkMode />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 2.5: FIELD WORK LOG                                       */}
          {/* ============================================================== */}
          {mainTab === 'field' && (
            <div className="mt-2">
              <FieldPanel viewerRole="receptionist" user={user} workers={workers} darkMode accent="teal" />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3: DAILY REPORTS                                          */}
          {/* ============================================================== */}
          {mainTab === 'report' && (
            <div className="mt-2">
              <ReportsPanel user={user} company={company} workers={workers} darkMode accent="teal" />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 3B: AFRO_CUB AI WORKBENCH                                 */}
          {/* ============================================================== */}
          {mainTab === 'ai' && (
            <div className="mt-2">
              <AfroCubAiPanel
                user={user}
                contextChatId={activeChat?.id || null}
                contextChatTitle={activeChat?.title || null}
                darkMode
                onCreateJobCardFromDraft={(d) => {
                  setDraftForJobModal(d);
                  setShowJobModal(true);
                }}
              />
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW 4: NOTIFICATIONS                                          */}
          {/* ============================================================== */}
          {mainTab === 'notifications' && (
            <div className="mt-2 rounded-2xl border border-white/10 bg-[#13161D] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <h2 className="font-display text-lg font-semibold text-white">Notifications</h2>
                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ['all', 'All'],
                      ['messages', 'Messages'],
                      ['jobs', 'Job Cards'],
                      ['studio', 'Studio Photos'],
                      ['payments', 'Payments'],
                    ] as const
                  ).map(([catKey, catLbl]) => (
                    <button
                      key={catKey}
                      type="button"
                      onClick={() => setNotifCategory(catKey)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        notifCategory === catKey
                          ? 'bg-[#2EA5AF] text-[#081214] font-semibold'
                          : 'bg-[#0D0F13] text-stone-400 hover:text-white'
                      }`}
                    >
                      {catLbl}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleMarkNotificationsRead}
                    className="ml-2 text-xs font-medium text-[#7BD7DF] hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                </div>
              </div>
              <div className="divide-y divide-white/10">
                {notifications
                  .filter((n) => {
                    if (notifCategory === 'all') return true;
                    const k = (n.kind || '').toLowerCase();
                    if (notifCategory === 'messages') return Boolean(n.link_chat_id) || k.includes('message');
                    if (notifCategory === 'studio') return k.includes('photo') || k.includes('studio');
                    if (notifCategory === 'payments') return k.includes('payment') || k.includes('balance');
                    if (notifCategory === 'jobs') return Boolean(n.link_job_id) || k.includes('job');
                    return true;
                  })
                  .map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (n.is_read === 0) {
                          apiRequest(`/api/notifications/${n.id}/read`, { method: 'POST' })
                            .then(() => loadAll())
                            .catch(() => {});
                        }
                        if (n.link_chat_id) {
                          setActiveChatId(n.link_chat_id);
                          setMainTab('chats');
                        } else if ((n.kind || '').includes('photo')) {
                          setMainTab('photos');
                        } else if (n.kind === 'field_entry') {
                          setMainTab('field');
                        } else if (n.link_job_id) {
                          setMainTab('jobs');
                        }
                      }}
                      className="flex w-full items-start justify-between gap-4 py-3 text-left hover:bg-white/[0.03] px-2 rounded-lg cursor-pointer"
                    >
                      <div>
                        <p className={`text-xs font-semibold ${n.is_read ? 'text-stone-400' : 'text-white'}`}>
                          {n.title}
                        </p>
                        <p className="mt-0.5 text-xs text-stone-400">{n.body}</p>
                      </div>
                      <span className="font-mono text-[11px] text-stone-500 shrink-0">
                        {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </button>
                  ))}
                {notifications.length === 0 && (
                  <p className="py-6 text-center text-xs text-stone-400">No notifications yet.</p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-5 border-t border-white/10 bg-[#12141B]/95 backdrop-blur-md lg:hidden">
        {(
          [
            ['dashboard', 'Home', Home],
            ['chats', 'Chats', MessageSquare],
            ['jobs', 'Jobs', Briefcase],
            ['report', 'Report', FileBarChart2],
            ['notifications', 'Alerts', Bell],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMainTab(key)}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              mainTab === key ? 'text-[#7BD7DF] font-semibold' : 'text-stone-400'
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="mt-0.5 text-[10px]">{label}</span>
          </button>
        ))}
      </nav>

      {showJobModal && (
        <JobCardModal
          chat={activeChat && activeChat.chat_type === 'client_reception' ? activeChat : null}
          workmateChats={workmateChats}
          workers={workers}
          catalog={catalog}
          initialDraft={draftForJobModal}
          onClose={() => {
            setShowJobModal(false);
            setDraftForJobModal(null);
          }}
          onCreated={() => {
            setShowJobModal(false);
            setDraftForJobModal(null);
            loadAll().catch(() => {});
          }}
        />
      )}

      {paymentJob && (
        <PaymentModal
          job={paymentJob}
          onClose={() => setPaymentJob(null)}
          onSuccess={() => loadAll().catch(() => {})}
        />
      )}

      {showWalkInModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setShowWalkInModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#141720] p-6 text-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold">Record Walk-In Client</h3>
              <button
                type="button"
                onClick={() => setShowWalkInModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateWalkIn} className="mt-4 space-y-3">
              {walkInError && (
                <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-400">
                  {walkInError}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-stone-300">Client Name</label>
                <input
                  type="text"
                  required
                  value={walkInName}
                  onChange={(e) => setWalkInName(e.target.value)}
                  placeholder="Gabriel"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-300">Phone Number</label>
                <input
                  type="tel"
                  value={walkInPhone}
                  onChange={(e) => setWalkInPhone(e.target.value)}
                  placeholder="+250 788 123 456"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-300">Service Requested</label>
                <select
                  value={walkInItemId}
                  onChange={(e) => setWalkInItemId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-sm text-white"
                >
                  <option value="">General / Custom Request</option>
                  {catalog.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title_en}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-300">Notes</label>
                <input
                  type="text"
                  value={walkInNotes}
                  onChange={(e) => setWalkInNotes(e.target.value)}
                  placeholder="Visited Kigali studio desk"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-sm text-white"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-white py-2.5 text-xs font-semibold text-[#0D0F13] hover:bg-stone-200 cursor-pointer"
              >
                Register Walk-In & Open Thread
              </button>
            </form>
          </div>
        </div>
      )}

      {showWorkmateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setShowWorkmateModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#141720] p-6 text-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-display text-lg font-semibold">New Workmate Thread</h3>
              <button
                type="button"
                onClick={() => setShowWorkmateModal(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-white/10 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateWorkmateThread} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-300">Thread Title</label>
                <input
                  type="text"
                  required
                  value={workmateTitle}
                  onChange={(e) => setWorkmateTitle(e.target.value)}
                  placeholder="e.g. Posters Desk or Studio Shoot"
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-300">Optional Direct Workmate</label>
                <select
                  value={workmatePeerId}
                  onChange={(e) => setWorkmatePeerId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-sm text-white"
                >
                  <option value="">Shared group channel</option>
                  {workmatesList
                    .filter((w) => w.id !== user.id)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.worker_category_name || w.role})
                      </option>
                    ))}
                </select>
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-[#2EA5AF] py-2.5 text-xs font-semibold text-[#081214] hover:bg-[#3cb9c4] cursor-pointer"
              >
                Create Channel
              </button>
            </form>
          </div>
        </div>
      )}

      <SmartRecipientModal
        open={smartSendOpen}
        draftMessage={quickPrompt}
        darkMode
        onClose={() => setSmartSendOpen(false)}
        onSent={(chat) => {
          setQuickPrompt('');
          setSmartSendOpen(false);
          setActiveChatId(chat.id);
          setChatSubTab(chat.chat_type === 'workmate' ? 'workmates' : 'clients');
          setMobileShowChat(true);
          setMainTab('chats');
          loadAll().catch(() => {});
        }}
      />

      <UserProfileModal
        target={profileTarget}
        viewerRole={user.role}
        darkMode
        onClose={() => setProfileTarget(null)}
        onOpenChatWithUser={(uid) => handleOpenDirectRecipient(uid).catch(() => {})}
        onOpenExistingChat={(cid) => {
          setActiveChatId(cid);
          setMobileShowChat(true);
          setMainTab('chats');
        }}
      />
    </div>
  );
};
