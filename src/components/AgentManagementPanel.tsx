import React, { useEffect, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  KeyRound,
  Link2,
  Lock,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { normalizePhoneClient } from '../lib/phone';
import type {
  AgentActionKey,
  AgentModuleKey,
  AgentPermissionSet,
  CustomerLinkReviewItem,
  PermissionAuditLog,
  StaffMember,
} from '../types';

const MODULE_META: Array<{ key: AgentModuleKey; label: string; desc: string }> = [
  { key: 'customer_management', label: 'Customer Management', desc: 'Client chats, onboarding, directory & walk-in links' },
  { key: 'job_card_management', label: 'Job Card Management', desc: 'Create, assign, review & approve job cards' },
  { key: 'studio_management', label: 'Studio & Photo Delivery', desc: 'Studio cashier log, photo queue & final delivery' },
  { key: 'financial_management', label: 'Balances, Payments & Other Services', desc: 'Record payments, RWF balances & transactions' },
  { key: 'contractor_management', label: 'Contractors & Payables', desc: 'Manage external contractors, history & payouts' },
  { key: 'employee_management', label: 'Staff & Availability', desc: 'View employees, categories & availability status' },
  { key: 'website_management', label: 'Website & Promotion Studio', desc: 'Edit sections, org chart slot, covers & promotions' },
  { key: 'ai_management', label: 'AI Control Settings', desc: 'Configure Afro_cub AI controls & knowledge base' },
  { key: 'afro_cub_ai', label: 'Use Afro_cub AI Assistant', desc: 'Access Afro_cub AI chat, extraction & mockup tools' },
  { key: 'reporting', label: 'Daily Reports & Analytics', desc: 'View reports, export PDFs & department analytics' },
];

const ACTION_COLUMNS: Array<{ key: AgentActionKey; label: string }> = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'assign', label: 'Assign' },
  { key: 'approve', label: 'Approve' },
  { key: 'record_payment', label: 'Pay' },
  { key: 'deliver', label: 'Deliver' },
  { key: 'publish', label: 'Publish' },
  { key: 'export', label: 'Export' },
];

export function createEmptyModules(): AgentPermissionSet['modules'] {
  return {
    customer_management: { enabled: false, actions: { view: false, create: false, edit: false } },
    job_card_management: { enabled: false, actions: { view: false, create: false, edit: false, assign: false, approve: false } },
    studio_management: { enabled: false, actions: { view: false, create: false, edit: false, assign: false, deliver: false } },
    financial_management: { enabled: false, actions: { view: false, create: false, record_payment: false, export: false } },
    contractor_management: { enabled: false, actions: { view: false, create: false, edit: false, record_payment: false, export: false } },
    employee_management: { enabled: false, actions: { view: false, create: false, edit: false } },
    website_management: { enabled: false, actions: { view: false, create: false, edit: false, publish: false } },
    ai_management: { enabled: false, actions: { view: false, create: false, edit: false } },
    afro_cub_ai: { enabled: false, actions: { view: false, create: false, edit: false } },
    reporting: { enabled: false, actions: { view: false, create: false, export: false } },
  };
}

function createPresetModules(preset: 'frontdesk' | 'cashier' | 'web_ai' | 'minimal'): AgentPermissionSet['modules'] {
  const base = createEmptyModules();
  if (preset === 'frontdesk') {
    base.customer_management = { enabled: true, actions: { view: true, create: true, edit: true } };
    base.job_card_management = { enabled: true, actions: { view: true, create: true, edit: true, assign: true, approve: true } };
    base.studio_management = { enabled: true, actions: { view: true, create: true, edit: true, assign: true, deliver: true } };
    base.afro_cub_ai = { enabled: true, actions: { view: true, create: true } };
  } else if (preset === 'cashier') {
    base.studio_management = { enabled: true, actions: { view: true, create: true, edit: false, deliver: false } };
    base.financial_management = { enabled: true, actions: { view: true, create: true, record_payment: true, export: true } };
    base.contractor_management = { enabled: true, actions: { view: true, record_payment: true, export: true } };
    base.reporting = { enabled: true, actions: { view: true, create: true, export: true } };
  } else if (preset === 'web_ai') {
    base.website_management = { enabled: true, actions: { view: true, create: true, edit: true, publish: true } };
    base.ai_management = { enabled: true, actions: { view: true, create: true, edit: true } };
    base.afro_cub_ai = { enabled: true, actions: { view: true, create: true, edit: true } };
  } else {
    base.customer_management = { enabled: true, actions: { view: true } };
  }
  return base;
}

interface CustomerLinkAuditEntry {
  id: string;
  online_user_name?: string | null;
  normalized_phone: string;
  action: string;
  actor_name: string;
  details: string | null;
  created_at: number;
}

export const AgentManagementPanel: React.FC = () => {
  const [sectionTab, setSectionTab] = useState<'agents' | 'customer_links'>('agents');
  const [agents, setAgents] = useState<StaffMember[]>([]);
  const [logs, setLogs] = useState<PermissionAuditLog[]>([]);
  const [linkReviews, setLinkReviews] = useState<CustomerLinkReviewItem[]>([]);
  const [linkAuditLogs, setLinkAuditLogs] = useState<CustomerLinkAuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newDept, setNewDept] = useState<AgentPermissionSet['assigned_department']>('all');
  const [newNotes, setNewNotes] = useState('');
  const [creating, setCreating] = useState(false);

  // Approve / Edit Permissions modal
  const [editingAgent, setEditingAgent] = useState<StaffMember | null>(null);
  const [modalMode, setModalMode] = useState<'edit' | 'approve'>('edit');
  const [editDept, setEditDept] = useState<AgentPermissionSet['assigned_department']>('all');
  const [editNotes, setEditNotes] = useState('');
  const [editDeptsScope, setEditDeptsScope] = useState<Array<'studio' | 'design' | 'other'>>(['studio', 'design', 'other']);
  const [editAllowPastReports, setEditAllowPastReports] = useState(false);
  const [editModules, setEditModules] = useState<AgentPermissionSet['modules']>(createEmptyModules());
  const [savingPerms, setSavingPerms] = useState(false);

  // Lifecycle Reason / Confirm Modal (Reject / Suspend / Deactivate / Revoke)
  const [lifecycleModal, setLifecycleModal] = useState<{
    agent: StaffMember;
    action: 'reject' | 'suspend' | 'deactivate' | 'revoke_permissions';
  } | null>(null);
  const [lifecycleReason, setLifecycleReason] = useState('');
  const [lifecycleBusy, setLifecycleBusy] = useState(false);

  // Customer link resolution note
  const [linkNotes, setLinkNotes] = useState<Record<string, string>>({});
  const [resolvingLinkId, setResolvingLinkId] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [agentsRes, logsRes, linksRes] = await Promise.all([
        apiRequest<{ agents: StaffMember[] }>('/api/manager/agents'),
        apiRequest<{ logs: PermissionAuditLog[] }>('/api/manager/permission-logs'),
        apiRequest<{ reviews: CustomerLinkReviewItem[]; auditLogs: CustomerLinkAuditEntry[] }>('/api/manager/customer-links'),
      ]);
      setAgents(agentsRes.agents || []);
      setLogs(logsRes.logs || []);
      setLinkReviews(linksRes.reviews || []);
      setLinkAuditLogs(linksRes.auditLogs || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load agent accounts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  const handleCreateAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    let cleanPhone: string | undefined;
    if (newPhone.trim()) {
      const pCheck = normalizePhoneClient(newPhone);
      if (!pCheck.valid || !pCheck.normalized) {
        setErrorMsg(pCheck.error || 'Enter a valid phone number.');
        return;
      }
      cleanPhone = pCheck.normalized;
    }

    setCreating(true);
    try {
      await apiRequest('/api/manager/agents', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          phone: cleanPhone,
          password: newPassword,
          assignedDepartment: newDept,
          notes: newNotes,
          permissions: {
            modules: createEmptyModules(),
            scope: { departments: ['studio', 'design', 'other'], allowPastReportsEdit: false },
          },
        }),
      });
      setShowCreate(false);
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      setNewNotes('');
      setFeedback('Agent account created with restricted default permissions. Grant specific modules anytime via Edit Permissions.');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create agent account.');
    } finally {
      setCreating(false);
    }
  };

  const openApproveModal = (agent: StaffMember) => {
    setEditingAgent(agent);
    setModalMode('approve');
    const reqDept = agent.requested_department;
    setEditDept(
      reqDept === 'studio' || reqDept === 'design' || reqDept === 'other' || reqDept === 'service'
        ? reqDept
        : 'all'
    );
    setEditNotes(agent.approval_notes || '');
    setEditDeptsScope(['studio', 'design', 'other']);
    setEditAllowPastReports(false);
    // Security baseline: ALL checkboxes start unchecked on review & approval
    setEditModules(createEmptyModules());
  };

  const openPermissionEditor = (agent: StaffMember) => {
    const p = agent.agent_permissions;
    setEditingAgent(agent);
    setModalMode('edit');
    setEditDept(p?.assigned_department || 'all');
    setEditNotes(p?.notes || '');
    setEditDeptsScope(p?.scope?.departments || ['studio', 'design', 'other']);
    setEditAllowPastReports(Boolean(p?.scope?.allowPastReportsEdit));
    setEditModules({ ...createEmptyModules(), ...(p?.modules ? JSON.parse(JSON.stringify(p.modules)) : {}) });
  };

  const toggleModuleEnabled = (modKey: AgentModuleKey) => {
    setEditModules((prev) => {
      const cur = prev[modKey] || { enabled: false, actions: {} };
      const nextEnabled = !cur.enabled;
      return {
        ...prev,
        [modKey]: {
          enabled: nextEnabled,
          actions: {
            ...cur.actions,
            view: nextEnabled,
          },
        },
      };
    });
  };

  const toggleModuleAction = (modKey: AgentModuleKey, actKey: AgentActionKey) => {
    setEditModules((prev) => {
      const cur = prev[modKey] || { enabled: false, actions: {} };
      const nextVal = !cur.actions?.[actKey];
      return {
        ...prev,
        [modKey]: {
          enabled: nextVal ? true : cur.enabled,
          actions: {
            ...cur.actions,
            [actKey]: nextVal,
          },
        },
      };
    });
  };

  const handleSavePermissionsOrApprove = async () => {
    if (!editingAgent) return;
    setSavingPerms(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const endpoint =
        modalMode === 'approve'
          ? `/api/manager/agents/${editingAgent.id}/approve`
          : `/api/manager/agents/${editingAgent.id}/permissions`;
      await apiRequest(endpoint, {
        method: modalMode === 'approve' ? 'POST' : 'PUT',
        body: JSON.stringify({
          assignedDepartment: editDept,
          notes: editNotes,
          modules: editModules,
          scope: {
            departments: editDeptsScope,
            allowPastReportsEdit: editAllowPastReports,
          },
        }),
      });
      setFeedback(
        modalMode === 'approve'
          ? `Approved & activated Agent account for ${editingAgent.name} with selected permissions.`
          : `Updated permissions for ${editingAgent.name} and pushed live to their session.`
      );
      setEditingAgent(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save agent permissions.');
    } finally {
      setSavingPerms(false);
    }
  };

  const handleReactivateAgent = async (agent: StaffMember) => {
    setErrorMsg(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/manager/agents/${agent.id}/status`, {
        method: 'POST',
        body: JSON.stringify({ action: 'reactivate' }),
      });
      setFeedback(`Reactivated Agent account for ${agent.name}.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not reactivate agent account.');
    }
  };

  const handleLifecycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lifecycleModal) return;
    setLifecycleBusy(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await apiRequest(`/api/manager/agents/${lifecycleModal.agent.id}/status`, {
        method: 'POST',
        body: JSON.stringify({
          action: lifecycleModal.action,
          reason: lifecycleReason.trim() || undefined,
        }),
      });
      const verb =
        lifecycleModal.action === 'reject'
          ? 'Rejected'
          : lifecycleModal.action === 'suspend'
          ? 'Suspended'
          : lifecycleModal.action === 'deactivate'
          ? 'Soft-deactivated'
          : 'Revoked all permissions for';
      setFeedback(`${verb} Agent account: ${lifecycleModal.agent.name}.`);
      setLifecycleModal(null);
      setLifecycleReason('');
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to execute agent action.');
    } finally {
      setLifecycleBusy(false);
    }
  };

  const handleResolveCustomerLink = async (reviewId: string, decision: 'approve' | 'reject' | 'unlink') => {
    setResolvingLinkId(reviewId);
    setErrorMsg(null);
    setFeedback(null);
    try {
      const res = await apiRequest<{ recordsMerged?: number }>(`/api/manager/customer-links/${reviewId}/resolve`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          notes: linkNotes[reviewId] || undefined,
        }),
      });
      setFeedback(
        decision === 'approve'
          ? `Approved customer phone link (${res.recordsMerged || 0} walk-in records transferred).`
          : decision === 'reject'
          ? 'Rejected phone-match link suggestion.'
          : 'Marked customer phone match as unlinked.'
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to resolve customer link.');
    } finally {
      setResolvingLinkId(null);
    }
  };

  const pendingAgents = agents.filter((a) => a.account_status === 'pending_approval');
  const configuredAgents = agents.filter((a) => a.account_status !== 'pending_approval');
  const pendingLinksCount = linkReviews.filter((r) => r.status === 'pending_review').length;

  const inputCls =
    'mt-1 w-full rounded-lg border border-white/15 bg-[#0D0F13] px-3 py-2 text-xs text-white focus:border-[#C7A6C7] focus:outline-none';

  return (
    <div className="space-y-5">
      {/* Header + Top Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#14161B] p-5">
        <div>
          <h3 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#C7A6C7]" />
            Agent Governance &amp; Account Linking Controls
          </h3>
          <p className="text-xs text-stone-400">
            Approve new Agent signups with default-off module grants, manage lifecycle lock/revoke, and review walk-in phone links.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSectionTab('agents')}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              sectionTab === 'agents' ? 'bg-[#C7A6C7] text-[#0B0A0E]' : 'border border-white/15 text-stone-300'
            }`}
          >
            Agents &amp; Approvals ({pendingAgents.length > 0 ? `${pendingAgents.length} Pending` : agents.length})
          </button>
          <button
            type="button"
            onClick={() => setSectionTab('customer_links')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              sectionTab === 'customer_links' ? 'bg-amber-400 text-[#0B0A0E]' : 'border border-white/15 text-stone-300'
            }`}
          >
            <PhoneCall className="h-3.5 w-3.5" />
            Customer Phone Links ({pendingLinksCount > 0 ? `${pendingLinksCount} Pending` : linkReviews.length})
          </button>
          {sectionTab === 'agents' && (
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5D2D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              New Agent Account
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {sectionTab === 'agents' && (
        <>
          {/* Create Agent Form */}
          {showCreate && (
            <form onSubmit={handleCreateAgent} className="rounded-2xl border border-white/15 bg-[#14161B] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-display text-sm font-semibold text-white">Create Delegated Agent Account</h4>
                <button type="button" onClick={() => setShowCreate(false)} className="text-stone-400 hover:text-white cursor-pointer">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-[11px] text-stone-400">Full Name *</label>
                  <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-400">Email *</label>
                  <input type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-400">Phone</label>
                  <input type="text" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+250 788..." className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-400">Initial Password (min 6 chars) *</label>
                  <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-400">Assigned Department</label>
                  <select
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value as AgentPermissionSet['assigned_department'])}
                    className={inputCls}
                  >
                    <option value="all">All Departments</option>
                    <option value="studio">Cinematography / Studio</option>
                    <option value="design">Designing Department</option>
                    <option value="other">Other Services &amp; Contractors</option>
                    <option value="service">Front Desk Service</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-stone-400">Role Notes</label>
                  <input type="text" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="e.g., Shift supervisor" className={inputCls} />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreate(false)} className="rounded-lg border border-white/15 px-3 py-2 text-xs text-stone-300 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="rounded-lg bg-[#C7A6C7] px-4 py-2 text-xs font-semibold text-[#0B0A0E] cursor-pointer">
                  {creating ? 'Creating...' : 'Create Agent Account'}
                </button>
              </div>
            </form>
          )}

          {/* Pending Agent Approvals Queue */}
          {pendingAgents.length > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/5 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-semibold text-amber-300 flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Pending Agent Applications ({pendingAgents.length})
                </h4>
                <span className="text-[11px] text-amber-200/80">
                  All modules default to UNCHECKED until explicitly granted during approval.
                </span>
              </div>
              <div className="space-y-2.5">
                {pendingAgents.map((ag) => (
                  <div
                    key={ag.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-[#0D0F13] p-4 text-xs"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-white">{ag.name}</span>
                        <span className="font-mono text-[11px] text-stone-400">{ag.email}</span>
                        {ag.phone && <span className="font-mono text-[11px] text-emerald-300">{ag.phone}</span>}
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-300">
                          Pending Approval
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-400">
                        Requested Dept: <span className="text-stone-200">{ag.requested_department || 'Not specified'}</span>
                        {ag.approval_notes ? ` · Note: "${ag.approval_notes}"` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openApproveModal(ag)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Review &amp; Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLifecycleModal({ agent: ag, action: 'reject' });
                          setLifecycleReason('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10 cursor-pointer"
                      >
                        <UserX className="h-3.5 w-3.5" />
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Configured Agents Roster */}
          <div className="rounded-2xl border border-white/10 bg-[#14161B] p-5 space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">
              Agent Roster ({configuredAgents.length})
            </h4>
            {loading && agents.length === 0 ? (
              <p className="text-xs text-stone-400">Loading agent roster...</p>
            ) : configuredAgents.length === 0 ? (
              <p className="text-xs text-stone-400">No active, suspended, or rejected Agent accounts yet.</p>
            ) : (
              <div className="space-y-2.5">
                {configuredAgents.map((ag) => {
                  const mods = ag.agent_permissions?.modules;
                  const enabledMods = mods
                    ? MODULE_META.filter((m) => mods[m.key]?.enabled).map((m) => m.label)
                    : [];
                  const status = ag.account_status || (ag.is_locked ? 'suspended' : 'active');
                  const isSuspendedOrRejected = status === 'suspended' || status === 'rejected' || ag.is_locked === 1;
                  return (
                    <div
                      key={ag.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0D0F13] p-4 text-xs"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">{ag.name}</span>
                          <span className="font-mono text-[11px] text-stone-400">{ag.email}</span>
                          {ag.phone && <span className="font-mono text-[11px] text-stone-400">{ag.phone}</span>}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                              status === 'rejected'
                                ? 'bg-red-500/20 text-red-300'
                                : isSuspendedOrRejected
                                ? 'bg-amber-500/20 text-amber-300'
                                : ag.is_online
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-white/10 text-stone-300'
                            }`}
                          >
                            {status === 'rejected'
                              ? 'Rejected'
                              : isSuspendedOrRejected
                              ? 'Suspended'
                              : ag.is_online
                              ? 'Online'
                              : 'Active'}
                          </span>
                          <span className="rounded bg-[#C7A6C7]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#E6CEE6]">
                            Dept: {ag.agent_permissions?.assigned_department || 'all'}
                          </span>
                        </div>
                        <p className="text-[11px] text-stone-400">
                          Enabled modules: {enabledMods.length > 0 ? enabledMods.join(' · ') : 'None (Restricted)'}
                        </p>
                        {ag.rejected_reason && (
                          <p className="text-[11px] text-red-300">Note: {ag.rejected_reason}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openPermissionEditor(ag)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/15 cursor-pointer"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#C7A6C7]" />
                          Edit Permissions
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setLifecycleModal({ agent: ag, action: 'revoke_permissions' });
                            setLifecycleReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 px-2.5 py-1.5 text-xs text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                          title="Reset all module permissions to zero"
                        >
                          <ShieldOff className="h-3.5 w-3.5" />
                          Revoke All
                        </button>
                        {isSuspendedOrRejected ? (
                          <button
                            type="button"
                            onClick={() => handleReactivateAgent(ag)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 px-2.5 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/10 cursor-pointer"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                            Reactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setLifecycleModal({ agent: ag, action: 'suspend' });
                              setLifecycleReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/30 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Lock className="h-3.5 w-3.5" />
                            Suspend
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setLifecycleModal({ agent: ag, action: 'deactivate' });
                            setLifecycleReason('');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-stone-500/30 px-2 py-1.5 text-xs text-stone-400 hover:text-red-400 cursor-pointer"
                          title="Soft-deactivate Agent"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Permission Audit Logs */}
          <div className="rounded-2xl border border-white/10 bg-[#14161B] p-5 space-y-3">
            <h4 className="font-display text-sm font-semibold text-white flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              Permission &amp; Governance Audit Log ({logs.length})
            </h4>
            <div className="max-h-60 overflow-y-auto space-y-2 text-xs">
              {logs.length === 0 ? (
                <p className="text-stone-400">No permission changes recorded yet.</p>
              ) : (
                logs.map((l) => (
                  <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D0F13] px-3 py-2">
                    <div>
                      <span className="font-semibold text-white">{l.actor_name}</span>{' '}
                      <span className="text-stone-400">({l.action.replace(/_/g, ' ')})</span> →{' '}
                      <span className="text-[#C7A6C7]">{l.target_user_name || l.target_user_id}</span>
                    </div>
                    <span className="font-mono text-[10px] text-stone-500">
                      {new Date(l.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* TAB 2: CUSTOMER PHONE-MATCH WALK-IN LINK REVIEW QUEUE */}
      {sectionTab === 'customer_links' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-white/10 bg-[#14161B] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="font-display text-sm font-semibold text-white flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-amber-400" />
                  Walk-In &amp; Online Customer Phone-Match Queue ({linkReviews.length})
                </h4>
                <p className="text-xs text-stone-400">
                  Approving merges historical studio sessions, Job Cards, and balances onto the online customer account without silent auto-merging.
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadData()}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-stone-200 hover:bg-white/10 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </button>
            </div>

            {linkReviews.length === 0 ? (
              <p className="text-xs text-stone-400">No phone-match candidates awaiting manager verification.</p>
            ) : (
              <div className="space-y-3">
                {linkReviews.map((rev) => {
                  const isPending = rev.status === 'pending_review';
                  const totalOrders =
                    Number(rev.walkin_studio_count || 0) +
                    Number(rev.walkin_jobs_count || 0) +
                    Number(rev.walkin_other_count || 0);
                  return (
                    <div key={rev.id} className="rounded-xl border border-white/10 bg-[#0D0F13] p-4 text-xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                            {rev.normalized_phone}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              isPending
                                ? 'bg-amber-500/20 text-amber-300'
                                : rev.status === 'approved'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-stone-600/30 text-stone-400'
                            }`}
                          >
                            {rev.status.replace('_', ' ')}
                          </span>
                          <span className="text-[11px] text-stone-400">{rev.match_reason}</span>
                        </div>
                        <span className="font-mono text-[10px] text-stone-500">
                          {new Date(rev.created_at).toLocaleString()}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                        <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                          <p className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                            Registered Online Account
                          </p>
                          <p className="mt-1 font-semibold text-white">{rev.online_user_name || 'Online Customer'}</p>
                          <p className="text-[11px] text-stone-400 font-mono">
                            {rev.online_user_email || '—'} · {rev.online_user_phone || rev.normalized_phone}
                          </p>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                          <p className="text-[10px] uppercase tracking-wider text-amber-400 font-semibold">
                            Walk-In / Desk Record ({totalOrders} orders)
                          </p>
                          <p className="mt-1 font-semibold text-white">{rev.walkin_user_name || 'Walk-In Customer'}</p>
                          <p className="text-[11px] text-stone-400 font-mono">
                            Phone: {rev.walkin_user_phone || rev.normalized_phone} · Studio {rev.walkin_studio_count || 0} / Jobs {rev.walkin_jobs_count || 0} / Other {rev.walkin_other_count || 0}
                          </p>
                        </div>
                      </div>

                      {isPending ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={linkNotes[rev.id] || ''}
                            onChange={(e) => setLinkNotes((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                            placeholder="Optional manager verification note..."
                            className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-[#14161B] px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            disabled={resolvingLinkId === rev.id}
                            onClick={() => handleResolveCustomerLink(rev.id, 'approve')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500 cursor-pointer disabled:opacity-50"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve Merge
                          </button>
                          <button
                            type="button"
                            disabled={resolvingLinkId === rev.id}
                            onClick={() => handleResolveCustomerLink(rev.id, 'reject')}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 px-3 py-1.5 font-semibold text-red-300 hover:bg-red-500/10 cursor-pointer disabled:opacity-50"
                          >
                            <Ban className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-400">
                          <span>
                            Resolved by <strong className="text-white">{rev.resolved_by_name || 'Manager'}</strong>
                            {rev.resolution_notes ? ` — ${rev.resolution_notes}` : ''}
                          </span>
                          {rev.status === 'approved' && (
                            <button
                              type="button"
                              disabled={resolvingLinkId === rev.id}
                              onClick={() => handleResolveCustomerLink(rev.id, 'unlink')}
                              className="rounded border border-white/15 px-2.5 py-1 text-[11px] text-stone-300 hover:bg-white/10 cursor-pointer"
                            >
                              Mark Unlinked
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#14161B] p-5 space-y-3">
            <h4 className="font-display text-sm font-semibold text-white">Customer Link Audit Trail ({linkAuditLogs.length})</h4>
            <div className="max-h-56 overflow-y-auto space-y-2 text-xs">
              {linkAuditLogs.length === 0 ? (
                <p className="text-stone-400">No customer linking events logged yet.</p>
              ) : (
                linkAuditLogs.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0D0F13] px-3 py-2">
                    <div>
                      <span className="font-semibold text-white">{a.actor_name}</span>{' '}
                      <span className="text-amber-300">{a.action.replace(/_/g, ' ')}</span>{' '}
                      <span className="font-mono text-emerald-300">{a.normalized_phone}</span>
                      {a.online_user_name ? ` (${a.online_user_name})` : ''}
                      {a.details ? <span className="text-stone-400"> — {a.details}</span> : null}
                    </div>
                    <span className="font-mono text-[10px] text-stone-500">
                      {new Date(a.created_at).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Approve or Edit Permissions Matrix Modal */}
      {editingAgent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto">
          <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#14161B] p-5 text-white shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h4 className="font-display text-base font-semibold">
                  {modalMode === 'approve'
                    ? `Approve Agent Application — ${editingAgent.name}`
                    : `Permission Matrix — ${editingAgent.name}`}
                </h4>
                <p className="text-xs text-stone-400">
                  {editingAgent.email}
                  {modalMode === 'approve' ? ' · Select only the modules this Agent should access (all unchecked by default).' : ''}
                </p>
              </div>
              <button type="button" onClick={() => setEditingAgent(null)} className="text-stone-400 hover:text-white cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-stone-400 font-medium">Optional Presets:</span>
              <button type="button" onClick={() => setEditModules(createEmptyModules())} className="rounded border border-white/15 bg-white/5 px-2.5 py-1 hover:bg-white/10 cursor-pointer">
                Uncheck All
              </button>
              <button type="button" onClick={() => setEditModules(createPresetModules('frontdesk'))} className="rounded border border-white/15 bg-white/5 px-2.5 py-1 hover:bg-white/10 cursor-pointer">
                Front Desk Supervisor
              </button>
              <button type="button" onClick={() => setEditModules(createPresetModules('cashier'))} className="rounded border border-white/15 bg-white/5 px-2.5 py-1 hover:bg-white/10 cursor-pointer">
                Cashier &amp; Balances
              </button>
              <button type="button" onClick={() => setEditModules(createPresetModules('web_ai'))} className="rounded border border-white/15 bg-white/5 px-2.5 py-1 hover:bg-white/10 cursor-pointer">
                Website &amp; AI Admin
              </button>
              <button type="button" onClick={() => setEditModules(createPresetModules('minimal'))} className="rounded border border-white/15 bg-white/5 px-2.5 py-1 hover:bg-white/10 cursor-pointer">
                Minimal View-Only
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
              <div>
                <label className="block text-[11px] text-stone-400">Assigned Department</label>
                <select
                  value={editDept}
                  onChange={(e) => setEditDept(e.target.value as AgentPermissionSet['assigned_department'])}
                  className={inputCls}
                >
                  <option value="all">All Departments</option>
                  <option value="studio">Cinematography / Studio</option>
                  <option value="design">Designing Department</option>
                  <option value="other">Other Services</option>
                  <option value="service">Customer Service Desk</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-stone-400">Department Scope</label>
                <div className="mt-2 flex flex-wrap gap-3">
                  {(['studio', 'design', 'other'] as const).map((d) => (
                    <label key={d} className="flex items-center gap-1.5 text-[11px] capitalize cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editDeptsScope.includes(d)}
                        onChange={(e) =>
                          setEditDeptsScope((prev) =>
                            e.target.checked ? [...prev, d] : prev.filter((x) => x !== d)
                          )
                        }
                      />
                      {d}
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-[11px] text-stone-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editAllowPastReports}
                    onChange={(e) => setEditAllowPastReports(e.target.checked)}
                  />
                  Allow Editing Locked Past Reports
                </label>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="bg-white/5 text-[11px] uppercase text-stone-400">
                  <tr>
                    <th className="p-2.5">Module</th>
                    <th className="p-2.5 text-center">Enabled</th>
                    {ACTION_COLUMNS.map((ac) => (
                      <th key={ac.key} className="p-2.5 text-center">{ac.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {MODULE_META.map((mod) => {
                    const mPerm = editModules[mod.key] || { enabled: false, actions: {} };
                    return (
                      <tr key={mod.key} className="hover:bg-white/[0.02]">
                        <td className="p-2.5">
                          <div className="font-semibold text-white">{mod.label}</div>
                          <div className="text-[10px] text-stone-400">{mod.desc}</div>
                        </td>
                        <td className="p-2.5 text-center">
                          <input
                            type="checkbox"
                            checked={Boolean(mPerm.enabled)}
                            onChange={() => toggleModuleEnabled(mod.key)}
                            className="h-4 w-4 cursor-pointer accent-[#C7A6C7]"
                          />
                        </td>
                        {ACTION_COLUMNS.map((ac) => (
                          <td key={ac.key} className="p-2.5 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(mPerm.actions?.[ac.key])}
                              onChange={() => toggleModuleAction(mod.key, ac.key)}
                              className="h-3.5 w-3.5 cursor-pointer accent-emerald-400"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div>
              <label className="block text-[11px] text-stone-400">Manager Governance Notes</label>
              <input type="text" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className={inputCls} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingAgent(null)}
                className="rounded-lg border border-white/15 px-4 py-2 text-xs text-stone-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingPerms}
                onClick={handleSavePermissionsOrApprove}
                className="rounded-lg bg-[#C7A6C7] px-5 py-2 text-xs font-semibold text-[#0B0A0E] hover:bg-[#d8bdd8] disabled:opacity-50 cursor-pointer"
              >
                {savingPerms
                  ? 'Saving...'
                  : modalMode === 'approve'
                  ? 'Approve & Activate Agent'
                  : 'Save & Apply Permissions Live'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lifecycle Action Reason / Confirmation Modal */}
      {lifecycleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setLifecycleModal(null)}
        >
          <form
            onSubmit={handleLifecycleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-white/15 bg-[#14161B] p-5 text-white shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="font-display text-sm font-semibold capitalize">
                {lifecycleModal.action.replace('_', ' ')} — {lifecycleModal.agent.name}
              </h3>
              <button type="button" onClick={() => setLifecycleModal(null)} className="cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-stone-400">
              {lifecycleModal.action === 'revoke_permissions'
                ? 'This resets all 10 module grants to unchecked immediately while keeping the Agent account record.'
                : lifecycleModal.action === 'deactivate'
                ? 'Soft-deactivates this Agent and ends active sessions while preserving financial & audit history.'
                : lifecycleModal.action === 'reject'
                ? 'Declines the Agent registration request and locks workspace access.'
                : 'Suspends this Agent account and terminates all active sessions immediately.'}
            </p>
            {lifecycleModal.action !== 'revoke_permissions' && (
              <div>
                <label className="block text-[11px] font-semibold uppercase text-stone-300 mb-1">
                  Reason / Audit Note
                </label>
                <input
                  type="text"
                  required={lifecycleModal.action === 'reject'}
                  value={lifecycleReason}
                  onChange={(e) => setLifecycleReason(e.target.value)}
                  placeholder="Enter reason for audit log..."
                  className={inputCls}
                />
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLifecycleModal(null)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={lifecycleBusy}
                className="rounded-lg bg-red-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer disabled:opacity-50"
              >
                {lifecycleBusy ? 'Applying...' : 'Confirm'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
