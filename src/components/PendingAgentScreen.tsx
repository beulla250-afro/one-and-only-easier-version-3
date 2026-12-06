import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, Home, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { AccountStatus } from '../types';
import { CompanyLogo } from './CompanyLogo';

export interface PendingAgentInfo {
  id: string;
  name: string;
  email?: string | null;
  role: string;
  account_status: AccountStatus;
  requested_department?: string | null;
  rejected_reason?: string | null;
  pendingToken?: string | null;
}

interface PendingAgentScreenProps {
  account: PendingAgentInfo;
  onStatusChanged?: (updated: PendingAgentInfo) => void;
  onBackToStorefront: () => void;
  onLogout: () => void;
}

export const PendingAgentScreen: React.FC<PendingAgentScreenProps> = ({
  account,
  onStatusChanged,
  onBackToStorefront,
  onLogout,
}) => {
  const [checking, setChecking] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleRefreshStatus = async () => {
    if (!account.pendingToken) {
      setStatusMessage('Sign in again with your Agent email to check the latest approval status.');
      return;
    }
    setChecking(true);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{ account: PendingAgentInfo }>(
        `/api/auth/pending-status?pendingToken=${encodeURIComponent(account.pendingToken)}`
      );
      if (res.account) {
        const merged: PendingAgentInfo = { ...res.account, pendingToken: account.pendingToken };
        onStatusChanged?.(merged);
        if (merged.account_status === 'active') {
          setStatusMessage('Your Agent account has been approved! Click Return & Sign In to open your workspace.');
        } else if (merged.account_status === 'rejected') {
          setStatusMessage('Your Agent application was declined by the System Manager.');
        } else if (merged.account_status === 'suspended') {
          setStatusMessage('Your Agent account is currently suspended.');
        } else {
          setStatusMessage('Still awaiting System Manager approval and permission assignment.');
        }
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to refresh approval status.');
    } finally {
      setChecking(false);
    }
  };

  const isRejected = account.account_status === 'rejected';
  const isSuspended = account.account_status === 'suspended';
  const isApproved = account.account_status === 'active';

  return (
    <div className="min-h-screen bg-[#0D0F13] text-stone-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#141720] p-6 sm:p-8 shadow-2xl space-y-5">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <CompanyLogo className="h-10 w-10" />
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white truncate">
                ONE AND ONLY DESIGNERS GROUP LTD
              </p>
              <p className="text-[11px] text-stone-400">Agent Access &amp; Security Gate</p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              isApproved
                ? 'bg-emerald-500/20 text-emerald-300'
                : isRejected || isSuspended
                ? 'bg-red-500/20 text-red-300'
                : 'bg-amber-500/20 text-amber-300'
            }`}
          >
            {isApproved ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> Approved
              </>
            ) : isRejected ? (
              <>
                <ShieldAlert className="h-3.5 w-3.5" /> Declined
              </>
            ) : isSuspended ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5" /> Suspended
              </>
            ) : (
              <>
                <Clock className="h-3.5 w-3.5" /> Pending Approval
              </>
            )}
          </span>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-lg font-bold text-white">
            {isApproved
              ? `Welcome, ${account.name} — Approved!`
              : isRejected
              ? 'Agent Application Declined'
              : isSuspended
              ? 'Agent Account Suspended'
              : 'Account Pending System Manager Approval'}
          </h1>
          <p className="text-xs leading-relaxed text-stone-300">
            {isApproved
              ? 'The Super Admin / System Manager has approved your Agent account and configured your operational permissions.'
              : isRejected
              ? account.rejected_reason ||
                'Your Agent registration request was declined by the System Manager. Contact management for details.'
              : isSuspended
              ? 'Access to operational workspaces is currently suspended by the System Manager.'
              : 'Your Agent application has been submitted with zero operational permissions by default. Operational dashboards, customer data, and financial views remain strictly locked until the System Manager approves your account.'}
          </p>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#0D0F13] p-4 space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-stone-400">Applicant Name</span>
            <span className="font-semibold text-white">{account.name}</span>
          </div>
          {account.email && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-400">Email</span>
              <span className="font-mono text-stone-200">{account.email}</span>
            </div>
          )}
          {account.requested_department && (
            <div className="flex justify-between gap-2">
              <span className="text-stone-400">Requested Department</span>
              <span className="capitalize font-medium text-emerald-300">{account.requested_department}</span>
            </div>
          )}
        </div>

        {statusMessage && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            {statusMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {account.pendingToken && !isApproved && (
            <button
              type="button"
              disabled={checking}
              onClick={handleRefreshStatus}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking...' : 'Refresh Approval Status'}
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-stone-300 hover:bg-white/10 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              {isApproved ? 'Return & Sign In' : 'Public Storefront'}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600/85 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-600 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
