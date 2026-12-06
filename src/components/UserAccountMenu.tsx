import React, { useEffect, useRef, useState } from 'react';
import { startRegistration } from '@simplewebauthn/browser';
import {
  ArrowLeftRight,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Download,
  Fingerprint,
  Globe,
  KeyRound,
  Laptop,
  Link2,
  Lock,
  LogOut,
  Moon,
  Shield,
  Smartphone,
  Sun,
  Trash2,
  Unlink,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { signInWithGooglePopup } from '../lib/firebase';
import { formatPhoneDisplay, normalizePhoneClient } from '../lib/phone';
import type { AuthMethodsSummary, Language, UserProfile, UserSessionItem, WebAuthnPasskeyItem } from '../types';
import { UserAvatar } from './UserAvatar';

interface UserAccountMenuProps {
  user: UserProfile;
  lang: Language;
  darkMode?: boolean;
  onChangeLang: (lang: Language) => void;
  onToggleTheme?: (nextDark: boolean) => void;
  onUserUpdated: (updated: UserProfile) => void;
  onSwitchProfile?: (user: UserProfile, token: string) => void;
  onLogout: () => void;
}

interface LinkedProfileRow {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  role: UserProfile['role'];
  account_status?: string | null;
  is_locked: number;
  avatar_url?: string | null;
  worker_category_name?: string | null;
}

type AccountTab = 'profile' | 'preferences' | 'security' | 'sessions' | 'passkeys';

export const UserAccountMenu: React.FC<UserAccountMenuProps> = ({
  user,
  lang,
  darkMode = false,
  onChangeLang,
  onToggleTheme,
  onUserUpdated,
  onSwitchProfile,
  onLogout,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<AccountTab>('profile');
  const menuRef = useRef<HTMLDivElement>(null);

  // Profile state
  const [name, setName] = useState(user.name || '');
  const [email, setEmail] = useState(user.email || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [preferredLanguage, setPreferredLanguage] = useState<Language>(user.preferred_language || lang);
  const [themePreference, setThemePreference] = useState<'light' | 'dark'>(
    user.theme_preference || (darkMode ? 'dark' : 'light')
  );
  const [notifyEmail, setNotifyEmail] = useState((user.notify_email ?? 1) === 1);
  const [notifySound, setNotifySound] = useState((user.notify_sound ?? 1) === 1);
  const [notifyJobUpdates, setNotifyJobUpdates] = useState((user.notify_job_updates ?? 1) === 1);

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Dual Staff/Customer Profile state
  const [linkedProfiles, setLinkedProfiles] = useState<LinkedProfileRow[]>([]);
  const [canCreateCustomerProfile, setCanCreateCustomerProfile] = useState(false);
  const [showCreateCustomerBox, setShowCreateCustomerBox] = useState(false);
  const [custPhone, setCustPhone] = useState('');
  const [custName, setCustName] = useState(user.name || '');
  const [custPassword, setCustPassword] = useState('');
  const [switchingId, setSwitchingId] = useState<string | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // Security / Sessions / Passkeys / Backup Codes state
  const [authMethods, setAuthMethods] = useState<AuthMethodsSummary | null>(null);
  const [sessions, setSessions] = useState<UserSessionItem[]>([]);
  const [passkeys, setPasskeys] = useState<WebAuthnPasskeyItem[]>([]);
  const [deviceLabel, setDeviceLabel] = useState('Workstation / Browser');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [loadingSec, setLoadingSec] = useState(false);

  useEffect(() => {
    setName(user.name || '');
    setEmail(user.email || '');
    setPhone(user.phone || '');
    setPreferredLanguage(user.preferred_language || lang);
    setThemePreference(user.theme_preference || (darkMode ? 'dark' : 'light'));
    setNotifyEmail((user.notify_email ?? 1) === 1);
    setNotifySound((user.notify_sound ?? 1) === 1);
    setNotifyJobUpdates((user.notify_job_updates ?? 1) === 1);
  }, [user, lang, darkMode]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const loadSecurityData = async () => {
    setLoadingSec(true);
    try {
      const [am, sessRes, pkRes, linkedRes] = await Promise.all([
        apiRequest<AuthMethodsSummary>('/api/account/auth-methods'),
        apiRequest<{ sessions: UserSessionItem[] }>('/api/account/sessions'),
        apiRequest<{ passkeys: WebAuthnPasskeyItem[] }>('/api/security/passkeys'),
        apiRequest<{ profiles: LinkedProfileRow[]; canCreateCustomerProfile: boolean }>('/api/account/linked-profiles'),
      ]);
      setAuthMethods(am);
      setSessions(sessRes.sessions);
      setPasskeys(pkRes.passkeys);
      setLinkedProfiles(linkedRes.profiles || []);
      setCanCreateCustomerProfile(Boolean(linkedRes.canCreateCustomerProfile));
    } catch {
      // non-blocking
    } finally {
      setLoadingSec(false);
    }
  };

  useEffect(() => {
    if (menuOpen) {
      apiRequest<{ profiles: LinkedProfileRow[]; canCreateCustomerProfile: boolean }>('/api/account/linked-profiles')
        .then((res) => {
          setLinkedProfiles(res.profiles || []);
          setCanCreateCustomerProfile(Boolean(res.canCreateCustomerProfile));
        })
        .catch(() => {});
    }
  }, [menuOpen]);

  useEffect(() => {
    if (modalOpen) {
      setErrorMsg(null);
      setFeedbackMsg(null);
      void loadSecurityData();
    }
  }, [modalOpen]);

  const openModalTab = (tab: AccountTab) => {
    setMenuOpen(false);
    setActiveTab(tab);
    setErrorMsg(null);
    setFeedbackMsg(null);
    setModalOpen(true);
  };

  const roleBadge =
    user.role === 'manager'
      ? 'Admin'
      : user.role === 'receptionist'
      ? 'Receptionist'
      : user.role === 'agent'
      ? 'Agent'
      : user.role === 'worker'
      ? user.worker_category_name || 'Staff'
      : 'Client';

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setErrorMsg('Please select a PNG, JPG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('Profile picture must be 5 MB or smaller.');
      return;
    }
    setErrorMsg(null);
    setFeedbackMsg(null);
    setUploadingAvatar(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result || ''));
        r.onerror = () => reject(new Error('Could not read file.'));
        r.readAsDataURL(file);
      });
      const res = await apiRequest<{ user: UserProfile }>('/api/account/avatar', {
        method: 'POST',
        body: JSON.stringify({ mimeType: file.type, dataBase64: dataUrl, dataUrl }),
      });
      onUserUpdated(res.user);
      setFeedbackMsg('Profile picture updated.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload avatar.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    let cleanPhone = phone.trim();
    if (cleanPhone) {
      const check = normalizePhoneClient(cleanPhone);
      if (!check.valid || !check.normalized) {
        setErrorMsg(check.error || 'Enter a valid phone number.');
        return;
      }
      cleanPhone = check.normalized;
    }
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          phone: cleanPhone,
          preferredLanguage,
          themePreference: user.role === 'client' ? undefined : themePreference,
          notifyEmail,
          notifySound,
          notifyJobUpdates,
        }),
      });
      onChangeLang(preferredLanguage);
      if (onToggleTheme && user.role !== 'client') {
        onToggleTheme(themePreference === 'dark');
      }
      onUserUpdated(res.user);
      setFeedbackMsg(lang === 'rw' ? 'Amakuru yabitswe neza.' : 'Account details & preferences saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSwitchToProfile = async (targetUserId: string) => {
    setErrorMsg(null);
    setSwitchingId(targetUserId);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/account/switch-profile', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      setMenuOpen(false);
      setModalOpen(false);
      onSwitchProfile?.(res.user, res.token);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not switch profile.');
    } finally {
      setSwitchingId(null);
    }
  };

  const handleCreateCustomerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    const check = normalizePhoneClient(custPhone);
    if (!check.valid || !check.normalized) {
      setErrorMsg(check.error || 'A valid separate phone number is required.');
      return;
    }
    setLoadingSec(true);
    try {
      const res = await apiRequest<{ ok: boolean; profile: LinkedProfileRow; linkReviewPending?: boolean }>(
        '/api/account/create-customer-profile',
        {
          method: 'POST',
          body: JSON.stringify({
            name: custName.trim() || user.name,
            phone: check.normalized,
            password: custPassword.trim() || undefined,
          }),
        }
      );
      setShowCreateCustomerBox(false);
      setCustPhone('');
      setCustPassword('');
      setFeedbackMsg(
        res.linkReviewPending
          ? 'Personal Customer profile created. Matching walk-in records were queued for Manager review.'
          : 'Personal Customer profile created! You can now switch between Staff and Personal Customer profiles.'
      );
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not create personal Customer profile.');
    } finally {
      setLoadingSec(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    if (newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setSavingPassword(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/account/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setFeedbackMsg(res.message || 'Password updated.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLinkGoogle = async () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setLoadingSec(true);
    try {
      const idToken = await signInWithGooglePopup();
      const res = await apiRequest<{ user: UserProfile; message: string }>('/api/account/google-link', {
        method: 'POST',
        body: JSON.stringify({
          idToken,
          currentPassword: authConfirmPassword || undefined,
        }),
      });
      onUserUpdated(res.user);
      setAuthConfirmPassword('');
      setFeedbackMsg(res.message || 'Google account linked.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not link Google account.');
    } finally {
      setLoadingSec(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setLoadingSec(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/account/google-unlink', {
        method: 'POST',
      });
      onUserUpdated(res.user);
      setFeedbackMsg('Google account unlinked.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not unlink Google account.');
    } finally {
      setLoadingSec(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await apiRequest(`/api/account/sessions/${sessionId}`, { method: 'DELETE' });
      setFeedbackMsg('Session signed out.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not revoke session.');
    }
  };

  const handleRevokeOthers = async () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await apiRequest('/api/account/sessions/revoke-others', { method: 'POST' });
      setFeedbackMsg('Signed out all other devices.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not sign out other sessions.');
    }
  };

  const handleRegisterPasskey = async () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    if (!window.PublicKeyCredential) {
      setErrorMsg('WebAuthn passkeys are not supported in this browser or embedded context.');
      return;
    }
    setLoadingSec(true);
    try {
      const { options } = await apiRequest<{ options: Record<string, unknown> }>(
        '/api/security/passkeys/register-options',
        {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: authConfirmPassword || undefined,
          }),
        }
      );
      const attResp = await startRegistration({ optionsJSON: options as never });
      await apiRequest('/api/security/passkeys/register-verify', {
        method: 'POST',
        body: JSON.stringify({
          response: attResp,
          deviceLabel: deviceLabel.trim() || 'Security Passkey',
        }),
      });
      setAuthConfirmPassword('');
      setFeedbackMsg('Passkey registered and active for sign-in.');
      void loadSecurityData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not register passkey.';
      if (/NotAllowedError|SecurityError|iframe|cross-origin/i.test(msg)) {
        setErrorMsg(
          'Biometric/Passkey prompt was blocked or cancelled by this browser/iframe context. Backup Recovery Codes and Google Recovery remain available.'
        );
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoadingSec(false);
    }
  };

  const handleDeletePasskey = async (credId: string) => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await apiRequest(`/api/security/passkeys/${credId}`, { method: 'DELETE' });
      setFeedbackMsg('Passkey removed.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not remove passkey.');
    }
  };

  const handleGenerateRecoveryCodes = async () => {
    setErrorMsg(null);
    setFeedbackMsg(null);
    setLoadingSec(true);
    try {
      const res = await apiRequest<{ codes: string[] }>('/api/security/recovery-codes/generate', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: authConfirmPassword || undefined,
        }),
      });
      setGeneratedCodes(res.codes);
      setCopiedCodes(false);
      setAuthConfirmPassword('');
      setFeedbackMsg('Generated 8 new one-time backup recovery codes. Store them safely right now.');
      void loadSecurityData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not generate backup codes.');
    } finally {
      setLoadingSec(false);
    }
  };

  const handleCopyCodes = async () => {
    if (!generatedCodes) return;
    await navigator.clipboard.writeText(generatedCodes.join('\n')).catch(() => {});
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  };

  const handleDownloadCodes = () => {
    if (!generatedCodes) return;
    const text = [
      'ONE AND ONLY DESIGNERS GROUP LTD — ADMIN BACKUP RECOVERY CODES',
      `Account: ${user.email || user.name}`,
      `Generated: ${new Date().toISOString()}`,
      '',
      'Each code works ONCE to regain admin access or reset your password:',
      ...generatedCodes,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `oneandonly_admin_recovery_codes_${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const surfaceCls = darkMode
    ? 'border-white/10 bg-[#14161B] text-white'
    : 'border-stone-200 bg-white text-[#111315]';
  const inputCls = darkMode
    ? 'border-white/15 bg-[#0D0F13] text-white placeholder-stone-500'
    : 'border-stone-300 bg-white text-[#111315]';
  const mutedCls = darkMode ? 'text-stone-400' : 'text-stone-500';
  const subCardCls = darkMode
    ? 'border-white/10 bg-white/[0.03]'
    : 'border-stone-200 bg-stone-50';

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((o) => !o)}
        className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
          darkMode
            ? 'border-white/10 bg-white/[0.04] text-white hover:bg-white/[0.09]'
            : 'border-stone-200 bg-white text-[#111315] hover:bg-stone-50'
        }`}
      >
        <UserAvatar src={user.avatar_url} name={user.name} size="sm" darkMode={darkMode} />
        <div className="hidden md:block leading-tight max-w-[140px]">
          <p className="truncate text-xs font-semibold">{user.name}</p>
          <p className={`truncate text-[10px] ${mutedCls}`}>{roleBadge}</p>
        </div>
        <ChevronDown className={`h-3.5 w-3.5 ${mutedCls}`} />
      </button>

      {menuOpen && (
        <div
          className={`absolute right-0 z-50 mt-2 w-64 rounded-2xl border p-2 shadow-2xl ${surfaceCls}`}
        >
          <div className={`border-b px-3 py-2.5 ${darkMode ? 'border-white/10' : 'border-stone-100'}`}>
            <p className="truncate text-xs font-semibold">{user.name}</p>
            <p className={`truncate text-[11px] ${mutedCls}`}>{user.email || roleBadge}</p>
            <span
              className={`mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                darkMode ? 'bg-emerald-500/20 text-emerald-300' : 'bg-emerald-50 text-[#0E5D2D]'
              }`}
            >
              {roleBadge}
            </span>
          </div>

          <div className="mt-1 space-y-0.5 text-xs">
            <button
              type="button"
              onClick={() => openModalTab('profile')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left cursor-pointer ${
                darkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-stone-100'
              }`}
            >
              <User className="h-4 w-4 text-emerald-500" />
              <span>{lang === 'rw' ? 'Umwirondoro wanjye' : 'My Profile'}</span>
            </button>
            <button
              type="button"
              onClick={() => openModalTab('preferences')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left cursor-pointer ${
                darkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-stone-100'
              }`}
            >
              <Globe className="h-4 w-4 text-sky-500" />
              <span>{user.role === 'client' ? (lang === 'rw' ? 'Ururimi & Amakuru' : 'Language & Alerts') : (lang === 'rw' ? 'Ibyifuzo & Ururimi' : 'Preferences & Theme')}</span>
            </button>
            <button
              type="button"
              onClick={() => openModalTab('security')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left cursor-pointer ${
                darkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-stone-100'
              }`}
            >
              <Lock className="h-4 w-4 text-amber-500" />
              <span>Password & Google Sign-In</span>
            </button>
            <button
              type="button"
              onClick={() => openModalTab('sessions')}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left cursor-pointer ${
                darkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-stone-100'
              }`}
            >
              <Laptop className="h-4 w-4 text-indigo-400" />
              <span>Active Sessions & Devices</span>
            </button>
            {user.role !== 'client' && (
              <button
                type="button"
                onClick={() => openModalTab('passkeys')}
                className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left cursor-pointer ${
                  darkMode ? 'hover:bg-white/[0.06]' : 'hover:bg-stone-100'
                }`}
              >
                <Fingerprint className="h-4 w-4 text-emerald-400" />
                <span>{user.role === 'manager' ? 'Passkeys & Backup Codes' : 'Security Passkeys'}</span>
              </button>
            )}
          </div>

          {onSwitchProfile && linkedProfiles.filter((lp) => lp.id !== user.id && lp.account_status === 'active' && lp.is_locked !== 1).length > 0 && (
            <div className={`mt-1.5 border-t pt-1.5 space-y-0.5 text-xs ${darkMode ? 'border-white/10' : 'border-stone-100'}`}>
              <p className={`px-3 py-1 text-[10px] font-semibold uppercase tracking-wider ${mutedCls}`}>
                Switch Profile
              </p>
              {linkedProfiles
                .filter((lp) => lp.id !== user.id && lp.account_status === 'active' && lp.is_locked !== 1)
                .map((lp) => (
                  <button
                    key={lp.id}
                    type="button"
                    disabled={switchingId === lp.id}
                    onClick={() => handleSwitchToProfile(lp.id)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left cursor-pointer ${
                      darkMode ? 'text-emerald-300 hover:bg-emerald-500/15' : 'text-[#0E5D2D] hover:bg-emerald-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 truncate">
                      <ArrowLeftRight className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate font-medium">
                        {lp.role === 'client' ? 'Personal Customer' : lp.worker_category_name || lp.role}
                      </span>
                    </span>
                  </button>
                ))}
            </div>
          )}

          <div className={`mt-1.5 border-t pt-1.5 ${darkMode ? 'border-white/10' : 'border-stone-100'}`}>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onLogout();
              }}
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium cursor-pointer ${
                darkMode ? 'text-red-300 hover:bg-red-500/15' : 'text-red-700 hover:bg-red-50'
              }`}
            >
              <LogOut className="h-4 w-4" />
              <span>{lang === 'rw' ? 'Sohoka' : 'Log Out'}</span>
            </button>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm overflow-y-auto"
          onClick={() => setModalOpen(false)}
        >
          <div
            className={`w-full max-w-2xl rounded-2xl border p-6 shadow-2xl my-auto max-h-[90vh] overflow-y-auto ${surfaceCls}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={`flex items-center justify-between border-b pb-3 ${darkMode ? 'border-white/10' : 'border-stone-200'}`}>
              <div className="flex items-center gap-3">
                <UserAvatar src={user.avatar_url} name={user.name} size="md" darkMode={darkMode} />
                <div>
                  <h3 className="font-display text-base font-semibold">Account &amp; Security Settings</h3>
                  <p className={`text-xs ${mutedCls}`}>
                    {user.name} · {roleBadge}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={`flex h-9 w-9 items-center justify-center rounded-lg cursor-pointer ${
                  darkMode ? 'text-stone-400 hover:bg-white/10' : 'text-stone-500 hover:bg-stone-100'
                }`}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className={`mt-4 flex flex-wrap gap-1.5 border-b pb-3 ${darkMode ? 'border-white/10' : 'border-stone-200'}`}>
              {(
                [
                  ['profile', 'Profile'],
                  ['preferences', 'Preferences'],
                  ['security', 'Password & Google'],
                  ['sessions', 'Active Sessions'],
                  ...(user.role !== 'client' ? ([['passkeys', user.role === 'manager' ? 'Passkeys & Codes' : 'Passkeys']] as const) : []),
                ] as Array<[AccountTab, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setActiveTab(key);
                    setErrorMsg(null);
                    setFeedbackMsg(null);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                    activeTab === key
                      ? 'bg-[#0E5D2D] text-white'
                      : darkMode
                      ? 'bg-white/[0.05] text-stone-300 hover:bg-white/10'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-500">
                {errorMsg}
              </div>
            )}
            {feedbackMsg && (
              <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500">
                {feedbackMsg}
              </div>
            )}

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                <div className={`flex flex-wrap items-center gap-4 rounded-xl border p-4 ${subCardCls}`}>
                  <UserAvatar src={user.avatar_url} name={user.name} size="xl" darkMode={darkMode} />
                  <div className="flex-1 min-w-[200px]">
                    <p className="text-xs font-semibold">Profile Picture</p>
                    <p className={`text-[11px] ${mutedCls}`}>PNG, JPG, or WebP up to 5 MB.</p>
                    <label className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#0E5D2D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#094722] cursor-pointer">
                      <Camera className="h-3.5 w-3.5" />
                      <span>{uploadingAvatar ? 'Uploading...' : 'Change Photo'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadingAvatar}
                        onChange={handleAvatarSelected}
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Phone Number</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+250 78..."
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${inputCls}`}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`w-full rounded-lg border px-3 py-2 text-sm ${inputCls}`}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg bg-[#0E5D2D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                  </button>
                </div>

                {/* Linked Dual Staff + Personal Customer Profiles Section */}
                {user.email && (linkedProfiles.length > 1 || canCreateCustomerProfile) && (
                  <div className={`rounded-xl border p-4 space-y-3 ${subCardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold flex items-center gap-1.5">
                          <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-500" />
                          Linked Email Profiles
                        </p>
                        <p className={`text-[11px] ${mutedCls}`}>
                          Company Staff and Personal Customer profiles share email only and maintain strict data isolation with separate phone numbers.
                        </p>
                      </div>
                      {canCreateCustomerProfile && !showCreateCustomerBox && (
                        <button
                          type="button"
                          onClick={() => setShowCreateCustomerBox(true)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5D2D] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#094722] cursor-pointer"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Create Personal Customer Profile
                        </button>
                      )}
                    </div>

                    {linkedProfiles.length > 1 && (
                      <div className="space-y-1.5">
                        {linkedProfiles.map((lp) => {
                          const isCurrent = lp.id === user.id;
                          return (
                            <div
                              key={lp.id}
                              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                                darkMode ? 'border-white/10 bg-[#0D0F13]' : 'border-stone-200 bg-white'
                              }`}
                            >
                              <div className="min-w-0">
                                <p className="font-semibold truncate">
                                  {lp.name}{' '}
                                  <span className="text-[10px] font-medium text-emerald-500">
                                    ({lp.role === 'client' ? 'Personal Customer' : lp.worker_category_name || lp.role})
                                  </span>
                                </p>
                                <p className={`text-[10px] font-mono ${mutedCls}`}>
                                  {lp.phone ? formatPhoneDisplay(lp.phone) : 'No phone recorded'}
                                </p>
                              </div>
                              {isCurrent ? (
                                <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                                  Active Profile
                                </span>
                              ) : onSwitchProfile && lp.account_status === 'active' && lp.is_locked !== 1 ? (
                                <button
                                  type="button"
                                  disabled={switchingId === lp.id}
                                  onClick={() => handleSwitchToProfile(lp.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0E5D2D] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#094722] cursor-pointer"
                                >
                                  <ArrowLeftRight className="h-3 w-3" />
                                  {switchingId === lp.id ? 'Switching...' : 'Switch'}
                                </button>
                              ) : (
                                <span className="text-[10px] text-amber-400">{lp.account_status || 'Inactive'}</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {showCreateCustomerBox && canCreateCustomerProfile && (
                      <div
                        className={`rounded-lg border p-3 space-y-2.5 ${
                          darkMode ? 'border-emerald-500/30 bg-[#0D0F13]' : 'border-emerald-200 bg-emerald-50/50'
                        }`}
                      >
                        <p className="text-xs font-semibold">New Personal Customer Profile</p>
                        <p className={`text-[11px] ${mutedCls}`}>
                          Must use a distinct phone number from your employee profile ({formatPhoneDisplay(user.phone) || 'none set'}).
                        </p>
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <input
                            type="text"
                            value={custName}
                            onChange={(e) => setCustName(e.target.value)}
                            placeholder="Customer Name"
                            className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                          />
                          <input
                            type="tel"
                            value={custPhone}
                            onChange={(e) => setCustPhone(e.target.value)}
                            placeholder="Different Personal Phone (+250 78...)"
                            className={`rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                          />
                        </div>
                        <input
                          type="password"
                          value={custPassword}
                          onChange={(e) => setCustPassword(e.target.value)}
                          placeholder="Optional separate customer password (min 6 chars)"
                          className={`w-full rounded-lg border px-3 py-1.5 text-xs ${inputCls}`}
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setShowCreateCustomerBox(false)}
                            className="px-3 py-1 text-xs text-stone-400 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={loadingSec}
                            onClick={(e) => void handleCreateCustomerProfile(e as unknown as React.FormEvent)}
                            className="rounded-lg bg-[#0E5D2D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-50"
                          >
                            {loadingSec ? 'Creating...' : 'Create Customer Profile'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </form>
            )}

            {/* PREFERENCES TAB */}
            {activeTab === 'preferences' && (
              <form onSubmit={handleSaveProfile} className="mt-4 space-y-4">
                <div className={`grid grid-cols-1 gap-3 ${user.role !== 'client' ? 'sm:grid-cols-2' : ''}`}>
                  <div>
                    <label className="block text-xs font-medium mb-1">Preferred Language</label>
                    <select
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value === 'rw' ? 'rw' : 'en')}
                      className={`w-full rounded-lg border px-3 py-2 text-sm ${inputCls}`}
                    >
                      <option value="en">English (EN)</option>
                      <option value="rw">Kinyarwanda (RW)</option>
                    </select>
                  </div>
                  {user.role !== 'client' && (
                    <div>
                      <label className="block text-xs font-medium mb-1">Interface Theme</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setThemePreference('light')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer ${
                            themePreference === 'light'
                              ? 'border-[#0E5D2D] bg-[#0E5D2D]/15 text-emerald-500'
                              : darkMode
                              ? 'border-white/10 text-stone-300'
                              : 'border-stone-200 text-stone-700'
                          }`}
                        >
                          <Sun className="h-3.5 w-3.5" /> Light
                        </button>
                        <button
                          type="button"
                          onClick={() => setThemePreference('dark')}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium cursor-pointer ${
                            themePreference === 'dark'
                              ? 'border-[#0E5D2D] bg-[#0E5D2D]/15 text-emerald-400'
                              : darkMode
                              ? 'border-white/10 text-stone-300'
                              : 'border-stone-200 text-stone-700'
                          }`}
                        >
                          <Moon className="h-3.5 w-3.5" /> Dark
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className={`rounded-xl border p-4 space-y-2.5 ${subCardCls}`}>
                  <p className="text-xs font-semibold">Notification Preferences</p>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Email / Account Alerts</span>
                    <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Message Chime Sound</span>
                    <input type="checkbox" checked={notifySound} onChange={(e) => setNotifySound(e.target.checked)} />
                  </label>
                  <label className="flex items-center justify-between text-xs cursor-pointer">
                    <span>Job Card &amp; Delivery Updates</span>
                    <input
                      type="checkbox"
                      checked={notifyJobUpdates}
                      onChange={(e) => setNotifyJobUpdates(e.target.checked)}
                    />
                  </label>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="rounded-lg bg-[#0E5D2D] px-5 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Apply Preferences'}
                  </button>
                </div>
              </form>
            )}

            {/* SECURITY: PASSWORD & CONNECTED GOOGLE */}
            {activeTab === 'security' && (
              <div className="mt-4 space-y-5">
                <form onSubmit={handleChangePassword} className={`rounded-xl border p-4 space-y-3 ${subCardCls}`}>
                  <p className="text-xs font-semibold flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-emerald-500" />
                    Change Password
                  </p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <input
                      type="password"
                      placeholder={authMethods?.hasPassword === false ? 'Optional (no password set)' : 'Current Password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={`rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="New Password (min 6)"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className={`rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      placeholder="Confirm Password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className={`rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="rounded-lg bg-[#0E5D2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-50"
                    >
                      {savingPassword ? 'Updating...' : 'Update Password'}
                    </button>
                  </div>
                </form>

                <div className={`rounded-xl border p-4 space-y-3 ${subCardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold flex items-center gap-1.5">
                        <Link2 className="h-3.5 w-3.5 text-sky-500" />
                        Connected Google Account
                      </p>
                      <p className={`text-[11px] ${mutedCls}`}>
                        {authMethods?.googleLinked
                          ? `Linked to ${authMethods.email || 'Google Account'} — ready for Google Sign-In & recovery.`
                          : 'No Google account linked yet. Link your verified Google account below.'}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        authMethods?.googleLinked
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-stone-500/20 text-stone-400'
                      }`}
                    >
                      {authMethods?.googleLinked ? 'Linked' : 'Not Linked'}
                    </span>
                  </div>

                  {authMethods?.hasPassword && (
                    <input
                      type="password"
                      placeholder="Current password (required to change linked Google when signed in by password)"
                      value={authConfirmPassword}
                      onChange={(e) => setAuthConfirmPassword(e.target.value)}
                      className={`w-full rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                    />
                  )}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={loadingSec}
                      onClick={handleLinkGoogle}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5D2D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-50"
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      {authMethods?.googleLinked ? 'Change Linked Google Account' : 'Link Google Account'}
                    </button>
                    {authMethods?.googleLinked && authMethods?.hasPassword && (
                      <button
                        type="button"
                        disabled={loadingSec}
                        onClick={handleUnlinkGoogle}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-500/35 px-3.5 py-2 text-xs font-medium text-red-400 hover:bg-red-500/10 cursor-pointer"
                      >
                        <Unlink className="h-3.5 w-3.5" />
                        Unlink Google
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* ACTIVE SESSIONS TAB */}
            {activeTab === 'sessions' && (
              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className={`text-xs ${mutedCls}`}>
                    Manage signed-in browsers and devices for this account.
                  </p>
                  {sessions.length > 1 && (
                    <button
                      type="button"
                      onClick={handleRevokeOthers}
                      className="rounded-lg border border-amber-500/35 px-3 py-1.5 text-xs font-medium text-amber-400 hover:bg-amber-500/10 cursor-pointer"
                    >
                      Sign Out All Other Devices
                    </button>
                  )}
                </div>

                {sessions.length === 0 ? (
                  <div className={`rounded-xl border p-4 text-xs ${subCardCls} ${mutedCls}`}>
                    {loadingSec ? 'Loading sessions...' : 'No active sessions recorded.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sessions.map((s) => (
                      <div
                        key={s.id}
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3 ${subCardCls}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Smartphone className="h-4 w-4 text-emerald-500 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">
                              {s.device_info}
                              {s.is_current && (
                                <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-400">
                                  Current Device
                                </span>
                              )}
                            </p>
                            <p className={`text-[11px] font-mono ${mutedCls}`}>
                              IP: {s.ip_address} · Last active {new Date(s.last_active_at).toLocaleString()}
                            </p>
                          </div>
                        </div>
                        {!s.is_current && (
                          <button
                            type="button"
                            onClick={() => handleRevokeSession(s.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/35 px-2.5 py-1 text-[11px] text-red-400 hover:bg-red-500/10 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> Sign Out
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* PASSKEYS & BACKUP CODES TAB (Staff / Admin) */}
            {activeTab === 'passkeys' && user.role !== 'client' && (
              <div className="mt-4 space-y-5">
                <div className={`rounded-xl border p-4 space-y-3 ${subCardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold flex items-center gap-1.5">
                        <Fingerprint className="h-4 w-4 text-emerald-400" />
                        WebAuthn Passkey / Device Biometrics ({passkeys.length})
                      </p>
                      <p className={`text-[11px] ${mutedCls}`}>
                        Register Windows Hello, Touch ID, Face ID, or a hardware security key for phishing-resistant login.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={deviceLabel}
                      onChange={(e) => setDeviceLabel(e.target.value)}
                      placeholder="Passkey Label (e.g. Office MacBook)"
                      className={`rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                    />
                    {authMethods?.hasPassword && (
                      <input
                        type="password"
                        value={authConfirmPassword}
                        onChange={(e) => setAuthConfirmPassword(e.target.value)}
                        placeholder="Confirm Current Password"
                        className={`rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                      />
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={loadingSec}
                    onClick={handleRegisterPasskey}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E5D2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#094722] cursor-pointer disabled:opacity-50"
                  >
                    <Fingerprint className="h-4 w-4" />
                    Register New Passkey
                  </button>

                  {passkeys.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      {passkeys.map((pk) => (
                        <div
                          key={pk.id}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                            darkMode ? 'border-white/10 bg-[#0D0F13]' : 'border-stone-200 bg-white'
                          }`}
                        >
                          <div>
                            <p className="font-semibold">{pk.device_label}</p>
                            <p className={`text-[10px] ${mutedCls}`}>
                              Added {new Date(pk.created_at).toLocaleDateString()}
                              {pk.last_used_at ? ` · Last used ${new Date(pk.last_used_at).toLocaleString()}` : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeletePasskey(pk.id)}
                            className="text-red-400 hover:underline text-[11px] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {user.role === 'manager' && (
                  <div className={`rounded-xl border p-4 space-y-3 ${subCardCls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold flex items-center gap-1.5">
                          <KeyRound className="h-4 w-4 text-amber-400" />
                          One-Time Admin Backup Recovery Codes
                        </p>
                        <p className={`text-[11px] ${mutedCls}`}>
                          Unused single-use codes remaining: <strong>{authMethods?.backupCodesRemaining ?? 0}</strong>.
                          Generating new codes replaces any previous unused codes.
                        </p>
                      </div>
                      <Shield className="h-4 w-4 text-emerald-500" />
                    </div>

                    {authMethods?.hasPassword && (
                      <input
                        type="password"
                        value={authConfirmPassword}
                        onChange={(e) => setAuthConfirmPassword(e.target.value)}
                        placeholder="Confirm Current Password (to generate recovery codes)"
                        className={`w-full rounded-lg border px-3 py-2 text-xs ${inputCls}`}
                      />
                    )}

                    <button
                      type="button"
                      disabled={loadingSec}
                      onClick={handleGenerateRecoveryCodes}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 cursor-pointer disabled:opacity-50"
                    >
                      <KeyRound className="h-4 w-4" />
                      Generate 8 One-Time Recovery Codes
                    </button>

                    {generatedCodes && (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 space-y-3">
                        <p className="text-[11px] font-semibold text-amber-300">
                          Save these codes immediately — they are hashed on the server and will NEVER be shown again:
                        </p>
                        <div className="grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
                          {generatedCodes.map((c) => (
                            <div
                              key={c}
                              className={`rounded border px-2 py-1.5 text-center select-all ${
                                darkMode ? 'border-white/15 bg-[#0D0F13] text-white' : 'border-amber-200 bg-white text-[#111315]'
                              }`}
                            >
                              {c}
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleCopyCodes}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0E5D2D] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                          >
                            {copiedCodes ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            {copiedCodes ? 'Copied' : 'Copy All'}
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadCodes}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 px-3 py-1.5 text-xs font-medium cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5" /> Download .txt
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
