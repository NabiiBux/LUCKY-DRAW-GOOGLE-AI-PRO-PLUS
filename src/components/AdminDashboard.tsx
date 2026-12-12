import React, { useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  History,
  Link as LinkIcon,
  Lock,
  LogOut,
  RotateCcw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  maskEmail,
  OperationType,
  sanitizeCsvCell,
} from '../lib/firebase';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  CampaignConfig,
  DrawRecord,
  ENTRY_LIMITS,
  LuckyDrawEntry,
} from '../types/luckyDraw';
import { LuckyDrawWheel } from './LuckyDrawWheel';

interface AdminDashboardProps {
  user: User | null;
  authReady: boolean;
  config: CampaignConfig;
  activeSection?: string;
  onNavigatePublic: () => void;
  registerCsvTrigger: (fn: () => void) => void;
}

type AdminTab = 'draw' | 'participants' | 'history' | 'settings';
type PoolScope = 'eligible' | 'selected';
type ParticipantFilter = 'all' | 'eligible' | 'winners';

function formatDate(d: Date | null): string {
  if (!d) return 'Just now';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  authReady,
  config,
  activeSection,
  onNavigatePublic,
  registerCsvTrigger,
}) => {
  const [isAdminVerified, setIsAdminVerified] = useState<boolean>(false);
  const [checkingAdmin, setCheckingAdmin] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminEmailInput, setAdminEmailInput] = useState<string>('');
  const [adminPassword, setAdminPassword] = useState<string>('');
  const [showAdminPassword, setShowAdminPassword] = useState<boolean>(false);
  const [signingInEmail, setSigningInEmail] = useState<boolean>(false);
  const [verificationSent, setVerificationSent] = useState<boolean>(false);

  const [entries, setEntries] = useState<LuckyDrawEntry[]>([]);
  const [draws, setDraws] = useState<DrawRecord[]>([]);
  const [loadingData, setLoadingData] = useState<boolean>(true);

  const [activeTab, setActiveTab] = useState<AdminTab>('draw');
  const [poolScope, setPoolScope] = useState<PoolScope>('eligible');
  const [winnerCount, setWinnerCount] = useState<number>(config.defaultWinnerCount || 5);
  const [drawTitle, setDrawTitle] = useState<string>('Weekly Gemini Family Invite Draw');
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [latestWinners, setLatestWinners] = useState<LuckyDrawEntry[]>([]);
  const [savingDraw, setSavingDraw] = useState<boolean>(false);
  const [drawSavedSuccess, setDrawSavedSuccess] = useState<boolean>(false);

  // Emails hidden by default for YouTube video recording privacy!
  const [showEmails, setShowEmails] = useState<boolean>(false);

  // Reset past winners state
  const [confirmResetWinners, setConfirmResetWinners] = useState<boolean>(false);
  const [resettingWinners, setResettingWinners] = useState<boolean>(false);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [participantFilter, setParticipantFilter] = useState<ParticipantFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteDrawId, setConfirmDeleteDrawId] = useState<string | null>(null);

  const [showCsvModal, setShowCsvModal] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const [settingsForm, setSettingsForm] = useState<CampaignConfig>(config);
  const [savingSettings, setSavingSettings] = useState<boolean>(false);

  useEffect(() => {
    setSettingsForm(config);
  }, [config]);

  useEffect(() => {
    if (activeSection === 'participants-table') setActiveTab('participants');
    else if (activeSection === 'draw-history') setActiveTab('history');
    else if (activeSection === 'draw-stage') setActiveTab('draw');
  }, [activeSection]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;

    const verify = async () => {
      setCheckingAdmin(true);
      if (!user) {
        if (active) {
          setIsAdminVerified(false);
          setCheckingAdmin(false);
        }
        return;
      }

      const isBootstrapAdmin =
        user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL && user.emailVerified;

      if (isBootstrapAdmin) {
        if (active) {
          setIsAdminVerified(true);
          setCheckingAdmin(false);
        }
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (active) {
          setIsAdminVerified(Boolean(user.emailVerified && adminSnap.exists()));
          setCheckingAdmin(false);
        }
      } catch {
        if (active) {
          setIsAdminVerified(false);
          setCheckingAdmin(false);
        }
      }
    };

    void verify();
    return () => {
      active = false;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (!authReady || !user || !isAdminVerified) {
      setLoadingData(false);
      return;
    }

    setLoadingData(true);
    const entriesQuery = query(
      collection(db, 'entries'),
      orderBy('createdAt', 'desc'),
      limit(5000)
    );

    const unsubEntries = onSnapshot(
      entriesQuery,
      (snapshot) => {
        const list: LuckyDrawEntry[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            firstName: String(data.firstName ?? ''),
            lastName: String(data.lastName ?? ''),
            email: String(data.email ?? ''),
            ticketCode: String(data.ticketCode ?? ''),
            agreedTerms: Boolean(data.agreedTerms),
            confirmedYouTubeSubscribe: Boolean(data.confirmedYouTubeSubscribe),
            confirmedVideoShare: Boolean(data.confirmedVideoShare),
            confirmedFacebookLikeShare: Boolean(data.confirmedFacebookLikeShare),
            isWinner: Boolean(data.isWinner),
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
          };
        });
        setEntries(list);
        setLoadingData(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'entries');
      }
    );

    const drawsQuery = query(
      collection(db, 'draws'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubDraws = onSnapshot(
      drawsQuery,
      (snapshot) => {
        const list: DrawRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title ?? ''),
            winnerCount: Number(data.winnerCount ?? 0),
            poolSize: Number(data.poolSize ?? 0),
            winnerIds: Array.isArray(data.winnerIds) ? data.winnerIds : [],
            winnerNames: Array.isArray(data.winnerNames) ? data.winnerNames : [],
            winnerEmails: Array.isArray(data.winnerEmails) ? data.winnerEmails : [],
            winnerTickets: Array.isArray(data.winnerTickets) ? data.winnerTickets : [],
            createdBy: String(data.createdBy ?? ''),
            createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
          };
        });
        setDraws(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'draws');
      }
    );

    return () => {
      unsubEntries();
      unsubDraws();
    };
  }, [authReady, user, isAdminVerified]);

  // Eligible users ALWAYS skip past winners until Reset Winners is clicked!
  const eligibleEntries = useMemo(
    () => entries.filter((entry) => !entry.isWinner),
    [entries]
  );

  const pastWinners = useMemo(
    () => entries.filter((entry) => entry.isWinner),
    [entries]
  );

  // Selected rows in the table also strictly exclude past winners
  const selectedEligibleEntries = useMemo(
    () => eligibleEntries.filter((entry) => selectedIds.has(entry.id)),
    [eligibleEntries, selectedIds]
  );

  const activeDrawPool = useMemo(() => {
    if (poolScope === 'selected') return selectedEligibleEntries;
    return eligibleEntries;
  }, [poolScope, eligibleEntries, selectedEligibleEntries]);

  const filteredParticipants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((item) => {
      if (participantFilter === 'eligible' && item.isWinner) return false;
      if (participantFilter === 'winners' && !item.isWinner) return false;
      if (!q) return true;
      return (
        item.firstName.toLowerCase().includes(q) ||
        item.lastName.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.ticketCode.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, participantFilter]);

  const csvContent = useMemo(() => {
    const headers = [
      '#',
      'First Name',
      'Last Name',
      'Email',
      'Ticket Code',
      'YouTube Subscribed',
      'Video Shared',
      'Facebook Liked & Shared',
      'Terms Agreed',
      'Status',
      'Submitted At',
    ];
    const rows = entries.map((e, index) =>
      [
        sanitizeCsvCell(index + 1),
        sanitizeCsvCell(e.firstName),
        sanitizeCsvCell(e.lastName),
        sanitizeCsvCell(e.email),
        sanitizeCsvCell(e.ticketCode),
        sanitizeCsvCell(e.confirmedYouTubeSubscribe ? 'Yes' : 'No'),
        sanitizeCsvCell(e.confirmedVideoShare ? 'Yes' : 'No'),
        sanitizeCsvCell(e.confirmedFacebookLikeShare ? 'Yes' : 'No'),
        sanitizeCsvCell(e.agreedTerms ? 'Yes' : 'No'),
        sanitizeCsvCell(e.isWinner ? 'Already Won (Skipped)' : 'Eligible'),
        sanitizeCsvCell(e.createdAt ? e.createdAt.toISOString() : ''),
      ].join(',')
    );
    return [headers.map((h) => sanitizeCsvCell(h)).join(','), ...rows].join('\n');
  }, [entries]);

  const csvPreviewMaskedContent = useMemo(() => {
    const headers = ['#', 'First Name', 'Last Name', 'Email', 'Ticket Code', 'Status'];
    const rows = entries.map((e, index) =>
      [
        sanitizeCsvCell(index + 1),
        sanitizeCsvCell(e.firstName),
        sanitizeCsvCell(e.lastName),
        sanitizeCsvCell(showEmails ? e.email : maskEmail(e.email)),
        sanitizeCsvCell(e.ticketCode),
        sanitizeCsvCell(e.isWinner ? 'Already Won (Skipped)' : 'Eligible'),
      ].join(',')
    );
    return [headers.map((h) => sanitizeCsvCell(h)).join(','), ...rows].join('\n');
  }, [entries, showEmails]);

  const downloadCsvFile = (content: string, filename: string) => {
    const blob = new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadFullCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(csvContent, `gnb-mentor-users-${stamp}.csv`);
  };

  useEffect(() => {
    registerCsvTrigger(handleDownloadFullCsv);
  });

  const handleDownloadWinnersCsv = () => {
    if (latestWinners.length === 0) return;
    const headers = ['Rank', 'First Name', 'Last Name', 'Email', 'Ticket Code'];
    const rows = latestWinners.map((w, idx) =>
      [
        sanitizeCsvCell(idx + 1),
        sanitizeCsvCell(w.firstName),
        sanitizeCsvCell(w.lastName),
        sanitizeCsvCell(w.email),
        sanitizeCsvCell(w.ticketCode),
      ].join(',')
    );
    const content = [headers.map((h) => sanitizeCsvCell(h)).join(','), ...rows].join('\n');
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(content, `gnb-mentor-winners-${stamp}.csv`);
  };

  const copyText = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // clipboard denied
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : 'Unable to sign in with Google.'
      );
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const normalizedEmail = adminEmailInput.trim().toLowerCase();
    if (!normalizedEmail) {
      setAuthError('Please enter your admin email.');
      return;
    }
    if (!adminPassword) {
      setAuthError('Please enter your admin password.');
      return;
    }
    setSigningInEmail(true);
    try {
      await signInWithEmailAndPassword(auth, normalizedEmail, adminPassword);
      setAdminPassword('');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed.';
      if (msg.includes('operation-not-allowed')) {
        setAuthError(
          'Password sign-in is not turned on yet in Firebase Console. Use Google Sign-In below with your authorized admin account, or enable Email/Password in Firebase Auth Providers.'
        );
      } else if (
        msg.includes('invalid-credential') ||
        msg.includes('wrong-password') ||
        msg.includes('user-not-found')
      ) {
        setAuthError(
          'Incorrect email or password. You can also use Sign in with Google below.'
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setSigningInEmail(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
      setVerificationSent(true);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Unable to send verification email.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setIsAdminVerified(false);
    setVerificationSent(false);
  };

  // Automatically save draw AND mark picked winners so they are skipped in future draws
  const saveWinnersImmediately = async (winners: LuckyDrawEntry[], poolCount: number) => {
    if (!user || winners.length === 0) return;
    setSavingDraw(true);
    try {
      const batch = writeBatch(db);
      const drawId = `draw_${Date.now()}`;
      const drawRef = doc(db, 'draws', drawId);

      batch.set(drawRef, {
        title: drawTitle.trim() || 'Weekly GNB Mentor Lucky Draw',
        winnerCount: winners.length,
        poolSize: poolCount,
        winnerIds: winners.map((w) => w.id),
        winnerNames: winners.map((w) => `${w.firstName} ${w.lastName}`),
        winnerEmails: winners.map((w) => w.email),
        winnerTickets: winners.map((w) => w.ticketCode),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
      });

      for (const winner of winners) {
        batch.update(doc(db, 'entries', winner.id), {
          isWinner: true,
        });
      }

      await batch.commit();
      setDrawSavedSuccess(true);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        winners.forEach((w) => next.delete(w.id));
        return next;
      });
      setActionNotice(
        `${winners.length} ${
          winners.length === 1 ? 'winner' : 'winners'
        } saved! They will be skipped automatically in future draws until you press Reset Winners.`
      );
      window.setTimeout(() => setActionNotice(null), 5000);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'draws');
    } finally {
      setSavingDraw(false);
    }
  };

  // Reset ONLY the past winners back to isWinner: false (never deletes users or draw history)
  const handleResetAllWinners = async () => {
    if (pastWinners.length === 0 || resettingWinners) return;
    setResettingWinners(true);
    try {
      const chunkSize = 400;
      for (let i = 0; i < pastWinners.length; i += chunkSize) {
        const chunk = pastWinners.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        for (const winner of chunk) {
          batch.update(doc(db, 'entries', winner.id), { isWinner: false });
        }
        await batch.commit();
      }
      setConfirmResetWinners(false);
      setLatestWinners([]);
      setDrawSavedSuccess(false);
      setActionNotice(
        `${pastWinners.length} past ${
          pastWinners.length === 1 ? 'winner' : 'winners'
        } reset and added back to the Lucky Draw pool.`
      );
      window.setTimeout(() => setActionNotice(null), 5000);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'entries');
    } finally {
      setResettingWinners(false);
    }
  };

  const handleResetSingleWinner = async (entryId: string) => {
    try {
      await updateDoc(doc(db, 'entries', entryId), { isWinner: false });
      setActionNotice('User reset back into eligible Lucky Draw pool.');
      window.setTimeout(() => setActionNotice(null), 3000);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `entries/${entryId}`);
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    try {
      await deleteDoc(doc(db, 'entries', entryId));
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(entryId);
        return next;
      });
      setConfirmDeleteId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `entries/${entryId}`);
    }
  };

  const handleDeleteDraw = async (drawId: string) => {
    try {
      await deleteDoc(doc(db, 'draws', drawId));
      setConfirmDeleteDrawId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `draws/${drawId}`);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'settings', 'config'), {
        campaignTitle: settingsForm.campaignTitle.trim() || 'GNB Mentor Lucky Draw',
        prizeName: settingsForm.prizeName.trim() || 'Gemini Family Invite',
        defaultWinnerCount: Math.min(
          Math.max(1, Number(settingsForm.defaultWinnerCount) || 5),
          ENTRY_LIMITS.maxWinnersPerDraw
        ),
        registrationOpen: Boolean(settingsForm.registrationOpen),
        youtubeChannelUrl: settingsForm.youtubeChannelUrl.trim(),
        youtubeVideoUrl: settingsForm.youtubeVideoUrl.trim(),
        facebookPageUrl: settingsForm.facebookPageUrl.trim(),
        updatedAt: serverTimestamp(),
      });
      setActionNotice('Settings saved.');
      window.setTimeout(() => setActionNotice(null), 3500);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/config');
    } finally {
      setSavingSettings(false);
    }
  };

  const toggleSelectAllVisibleEligible = () => {
    const visibleEligibleIds = filteredParticipants
      .filter((p) => !p.isWinner)
      .map((p) => p.id);
    const allSelected =
      visibleEligibleIds.length > 0 && visibleEligibleIds.every((id) => selectedIds.has(id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allSelected) {
        visibleEligibleIds.forEach((id) => next.delete(id));
      } else {
        visibleEligibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleRowSelect = (id: string, isWinner: boolean) => {
    if (isWinner) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const maxAllowedWinners = Math.min(
    Math.max(activeDrawPool.length, 1),
    ENTRY_LIMITS.maxWinnersPerDraw
  );

  if (!authReady || checkingAdmin) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <div className="text-sm text-slate-600 font-medium">Checking admin login...</div>
      </div>
    );
  }

  // Strict Admin Login Screen (admin email hidden from visitors)
  if (!user) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-md">
          <div className="px-8 py-5 bg-[#0F172A] text-white">
            <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold mb-1">
              <Lock className="w-4 h-4" />
              Protected Admin Access Only
            </div>
            <h1 className="text-xl font-bold">GNB Mentor Admin Login</h1>
          </div>

          <div className="p-8 space-y-5">
            <p className="text-xs text-slate-600 leading-relaxed">
              Only the authorized GNB Mentor admin account can open this backend. All other
              accounts are blocked.
            </p>

            {authError && (
              <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700 flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            {/* Admin Email + Password Form */}
            <form onSubmit={handlePasswordSignIn} className="space-y-3.5">
              <div>
                <label
                  htmlFor="adminEmailInput"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Admin Email
                </label>
                <input
                  id="adminEmailInput"
                  type="password"
                  inputMode="email"
                  autoComplete="username"
                  value={adminEmailInput}
                  onChange={(e) => setAdminEmailInput(e.target.value)}
                  placeholder="••••••••@••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="adminPassword"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="adminPassword"
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                    aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                  >
                    {showAdminPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={signingInEmail}
                className="w-full py-3 px-5 rounded-xl bg-[#0F172A] text-white text-sm font-bold hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {signingInEmail ? 'Signing in...' : 'Sign in with Password'}
              </button>
            </form>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-[11px] font-medium text-slate-400">OR</span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="w-full py-3 px-5 rounded-xl bg-amber-400 text-slate-950 text-sm font-bold hover:bg-amber-300 transition-colors cursor-pointer"
            >
              Sign in with Google
            </button>

            <button
              type="button"
              onClick={onNavigatePublic}
              className="w-full py-2.5 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Back to Public Form
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Signed in, check if email needs verification or is unauthorized
  if (!isAdminVerified) {
    const isAdminEmailUnverified =
      user.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL && !user.emailVerified;

    return (
      <div className="min-h-[75vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 shadow-md">
          <div className="flex items-center gap-2 text-red-600 text-sm font-semibold mb-2">
            <ShieldAlert className="w-5 h-5" />
            {isAdminEmailUnverified ? 'Email Verification Needed' : 'Access Denied'}
          </div>
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            {isAdminEmailUnverified ? 'Verify Your Admin Email' : 'Admin Account Only'}
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {isAdminEmailUnverified ? (
              <>
                Your admin email is not verified yet. Please verify your inbox link or sign in
                using <span className="font-semibold text-slate-900">Sign in with Google</span>.
              </>
            ) : (
              <>
                This account is not authorized. Only the GNB Mentor admin account can open this
                panel.
              </>
            )}
          </p>

          {isAdminEmailUnverified && (
            <button
              type="button"
              onClick={handleSendVerification}
              disabled={verificationSent}
              className="w-full mb-3 py-2.5 px-4 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 cursor-pointer"
            >
              {verificationSent
                ? 'Verification Email Sent — Check Inbox'
                : 'Send Verification Email'}
            </button>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
            >
              Switch Account
            </button>
            <button
              type="button"
              onClick={onNavigatePublic}
              className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Public Form
            </button>
          </div>
        </div>
      </div>
    );
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const publicUrl = `${origin}/`;
  const adminUrl = `${origin}/admin`;

  return (
    <div className="max-w-[1040px] mx-auto px-5 py-8 space-y-6">
      {/* Rich Royal Navy Header Banner with Email Hide/Show Toggle */}
      <div className="rounded-2xl bg-[#0F172A] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
        <div>
          <p className="text-xs font-semibold text-amber-400">
            GNB Mentor Admin · {showEmails && user.email ? user.email : '••••••••@••••••'}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-white mt-0.5">
            Weekly Lucky Draw &amp; CSV Console
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Global Hide / Show Emails Toggle (Default HIDDEN for video recording) */}
          <button
            type="button"
            onClick={() => setShowEmails((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showEmails
                ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                : 'bg-slate-800 border border-slate-600 text-emerald-300 hover:bg-slate-700'
            }`}
          >
            {showEmails ? (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                Hide Emails
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5" />
                Emails Hidden (Show)
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-700 bg-slate-800 text-xs font-semibold text-white hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className="p-3.5 rounded-xl border border-emerald-300 bg-emerald-50 flex items-center justify-between gap-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionNotice(null)}
            className="text-emerald-700 hover:text-emerald-950 cursor-pointer"
            aria-label="Close message"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4-Column Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-2xl bg-white divide-y lg:divide-y-0 lg:divide-x divide-slate-200 shadow-sm">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Total Users</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
            {loadingData ? '—' : entries.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Eligible in Pool</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-amber-600 mt-1">
            {loadingData ? '—' : eligibleEntries.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Skipped Past Winners</p>
          <p className="text-3xl font-bold font-mono tabular-nums text-emerald-600 mt-1">
            {loadingData ? '—' : pastWinners.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Form Status</p>
          <p className="text-lg font-bold text-blue-700 mt-2">
            {config.registrationOpen ? 'Open (Weekly)' : 'Paused'}
          </p>
        </div>
      </div>

      {/* Shareable Links + CSV Buttons */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-white border border-slate-200 rounded-2xl p-4 items-center shadow-sm">
        <div className="lg:col-span-5 flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F3F6FB] border border-slate-200">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <LinkIcon className="w-3 h-3 text-amber-600" />
              YouTube Share Link (Public)
            </p>
            <p className="text-xs font-mono text-slate-900 truncate mt-0.5">{publicUrl}</p>
          </div>
          <button
            type="button"
            onClick={() => copyText(publicUrl, 'public-url')}
            className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            {copiedKey === 'public-url' ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="lg:col-span-4 flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F3F6FB] border border-slate-200">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              Admin Link
            </p>
            <p className="text-xs font-mono text-slate-900 truncate mt-0.5">{adminUrl}</p>
          </div>
          <button
            type="button"
            onClick={() => copyText(adminUrl, 'admin-url')}
            className="px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 shrink-0 cursor-pointer"
          >
            {copiedKey === 'admin-url' ? 'Copied' : 'Copy'}
          </button>
        </div>

        <div className="lg:col-span-3 flex items-center gap-2 justify-end">
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileSpreadsheet className="w-4 h-4 text-amber-600" />
            View CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadFullCsv}
            disabled={entries.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Download CSV
          </button>
        </div>
      </div>

      {/* Past Winners Skip & Reset Control Bar */}
      {pastWinners.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-slate-900">
                {pastWinners.length} Past {pastWinners.length === 1 ? 'Winner' : 'Winners'}{' '}
                Automatically Skipped
              </p>
              <p className="text-xs text-slate-700 mt-0.5">
                Users who already won cannot be picked again until you press Reset Winners.
              </p>
            </div>
          </div>

          {confirmResetWinners ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetAllWinners}
                disabled={resettingWinners}
                className="px-4 py-2 rounded-lg bg-red-600 text-white text-xs font-bold hover:bg-red-700 cursor-pointer whitespace-nowrap"
              >
                {resettingWinners
                  ? 'Resetting...'
                  : `Confirm Reset (${pastWinners.length} Winners)`}
              </button>
              <button
                type="button"
                onClick={() => setConfirmResetWinners(false)}
                className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmResetWinners(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
              Reset Winners ({pastWinners.length})
            </button>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-xl w-fit shadow-xs">
        <button
          type="button"
          onClick={() => setActiveTab('draw')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'draw' ? 'bg-[#0F172A] text-white' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Trophy className="w-3.5 h-3.5 text-amber-400" />
          Lucky Draw
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('participants')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'participants'
              ? 'bg-[#0F172A] text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          CSV Sheet &amp; Users ({entries.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'history'
              ? 'bg-[#0F172A] text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          Winners Log ({draws.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            activeTab === 'settings'
              ? 'bg-[#0F172A] text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          Settings
        </button>
      </div>

      {/* TAB 1: LUCKY DRAW */}
      {activeTab === 'draw' && (
        <section id="draw-stage" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-3.5 bg-[#0F172A] text-white flex items-center justify-between">
              <span className="text-sm font-bold">Lucky Draw Spinner</span>
              <span className="text-xs font-mono text-amber-400">
                Eligible Pool: {activeDrawPool.length}
              </span>
            </div>

            <div className="p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="drawTitleInput"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Draw Name
                  </label>
                  <input
                    id="drawTitleInput"
                    type="text"
                    maxLength={ENTRY_LIMITS.titleMax}
                    value={drawTitle}
                    onChange={(e) => setDrawTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="winnerCountInput"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Number of Winners (Max {maxAllowedWinners})
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="winnerCountInput"
                      type="number"
                      min={1}
                      max={maxAllowedWinners}
                      value={winnerCount}
                      onChange={(e) => {
                        const val = parseInt(e.target.value, 10);
                        if (Number.isNaN(val)) setWinnerCount(1);
                        else setWinnerCount(Math.min(Math.max(1, val), maxAllowedWinners));
                      }}
                      className="w-20 px-3 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                    />
                    {[4, 5, 10].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          setWinnerCount(Math.min(preset, Math.max(activeDrawPool.length, 1)))
                        }
                        className={`px-3 py-2.5 rounded-lg text-xs font-mono font-bold border transition-colors cursor-pointer ${
                          winnerCount === preset
                            ? 'border-amber-500 bg-amber-100 text-amber-900'
                            : 'border-slate-200 bg-slate-50 text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    {activeDrawPool.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setWinnerCount(
                            Math.min(activeDrawPool.length, ENTRY_LIMITS.maxWinnersPerDraw)
                          )
                        }
                        className="px-3 py-2.5 rounded-lg text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-700 hover:text-slate-900 cursor-pointer whitespace-nowrap"
                      >
                        All
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <span className="text-xs font-semibold text-slate-600">
                  Draw Pool (Past Winners Skipped):
                </span>
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EEF2F7]">
                  <button
                    type="button"
                    onClick={() => setPoolScope('eligible')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      poolScope === 'eligible'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    All Eligible ({eligibleEntries.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPoolScope('selected')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      poolScope === 'selected'
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Custom Selected ({selectedEligibleEntries.length})
                  </button>
                </div>
              </div>

              <LuckyDrawWheel
                pool={activeDrawPool}
                winnerCount={winnerCount}
                isSpinning={isSpinning}
                disabled={activeDrawPool.length === 0 || savingDraw}
                onStartSpin={() => {
                  setIsSpinning(true);
                  setDrawSavedSuccess(false);
                }}
                onSpinComplete={(winners) => {
                  setIsSpinning(false);
                  setLatestWinners(winners);
                  void saveWinnersImmediately(winners, activeDrawPool.length);
                }}
              />
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-6 py-3.5 bg-[#1E293B] text-white flex items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold">Latest Winners</h2>
                <p className="text-[11px] text-slate-300">
                  {showEmails
                    ? 'Emails visible — click Hide Emails before recording'
                    : 'Emails hidden for video safety'}
                </p>
              </div>
              {latestWinners.length > 0 && (
                <span className="text-xs font-mono font-bold tabular-nums text-amber-400">
                  {latestWinners.length} Winners
                </span>
              )}
            </div>

            <div className="p-6 space-y-5">
              {latestWinners.length === 0 ? (
                <div className="py-14 px-4 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] text-center">
                  <Trophy className="w-8 h-8 text-amber-500 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-800">No winners drawn yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Pick 5 winners and click Spin Lucky Draw. Winners are saved and skipped
                    automatically next week.
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                    {latestWinners.map((winner, index) => (
                      <div
                        key={winner.id}
                        className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-mono font-semibold text-emerald-800 tabular-nums">
                            #{index + 1} · {winner.ticketCode}
                          </p>
                          <p className="text-sm font-bold text-slate-900 mt-0.5 truncate">
                            {winner.firstName} {winner.lastName}
                          </p>
                          <p className="text-xs font-mono text-slate-600 truncate">
                            {showEmails ? winner.email : maskEmail(winner.email)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(winner.email, `winner-${winner.id}`)}
                          className="px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-100 shrink-0 cursor-pointer"
                        >
                          {copiedKey === `winner-${winner.id}` ? 'Copied' : 'Copy Email'}
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2.5 pt-3 border-t border-slate-100">
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>
                        {savingDraw
                          ? 'Saving winners...'
                          : drawSavedSuccess
                          ? 'Saved! These winners will be skipped automatically next draw.'
                          : 'Winners selected'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          copyText(
                            latestWinners.map((w) => w.email).join(', '),
                            'all-winner-emails'
                          )
                        }
                        className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedKey === 'all-winner-emails' ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                            Copied All
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Emails
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadWinnersCsv}
                        className="py-2.5 px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Winners CSV
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: WELL-DESIGNED CSV SHEET & ALL USERS TABLE */}
      {activeTab === 'participants' && (
        <section
          id="participants-table"
          className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
        >
          <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#F8FAFC]">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search first name, last name, email, or ticket..."
                className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-white border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#E8EEF5]">
                {(['all', 'eligible', 'winners'] as ParticipantFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setParticipantFilter(f)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      participantFilter === f
                        ? 'bg-[#0F172A] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f === 'winners' ? 'Past Winners' : f}
                  </button>
                ))}
              </div>

              {selectedEligibleEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPoolScope('selected');
                    setActiveTab('draw');
                  }}
                  className="px-3.5 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Draw Checked ({selectedEligibleEntries.length})
                </button>
              )}
            </div>
          </div>

          {loadingData ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading CSV sheet...</div>
          ) : filteredParticipants.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-700">No users yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Share the public link in your YouTube video so users can join.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#0F172A] text-[11px] font-semibold text-slate-200">
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={
                          filteredParticipants.some((p) => !p.isWinner) &&
                          filteredParticipants
                            .filter((p) => !p.isWinner)
                            .every((p) => selectedIds.has(p.id))
                        }
                        onChange={toggleSelectAllVisibleEligible}
                        aria-label="Select all eligible users"
                        className="h-4 w-4 rounded accent-amber-400 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">First Name</th>
                    <th className="py-3 px-4">Last Name</th>
                    <th className="py-3 px-4">
                      Email ({showEmails ? 'Visible' : 'Hidden'})
                    </th>
                    <th className="py-3 px-4">Ticket</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredParticipants.map((item, idx) => (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        item.isWinner ? 'bg-amber-50/40' : 'hover:bg-[#F3F6FB]'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          disabled={item.isWinner}
                          checked={selectedIds.has(item.id)}
                          onChange={() => toggleRowSelect(item.id, item.isWinner)}
                          aria-label={`Select ${item.firstName} ${item.lastName}`}
                          className="h-4 w-4 rounded accent-slate-900 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-bold text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {item.firstName}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 whitespace-nowrap">
                        {item.lastName}
                      </td>
                      <td className="py-3 px-4 text-slate-700 font-mono text-xs">
                        {showEmails ? item.email : maskEmail(item.email)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs font-semibold text-amber-700">
                        {item.ticketCode}
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        <span
                          className={
                            item.isWinner
                              ? 'text-emerald-700 font-bold'
                              : 'text-slate-600 font-medium'
                          }
                        >
                          {item.isWinner ? 'Won (Skipped)' : 'Eligible'}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(item.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {item.isWinner && (
                            <button
                              type="button"
                              onClick={() => handleResetSingleWinner(item.id)}
                              className="text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleDeleteEntry(item.id)}
                                className="text-xs font-semibold text-red-600 hover:text-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-xs text-slate-500 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                              aria-label={`Delete ${item.firstName}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: WINNERS LOG */}
      {activeTab === 'history' && (
        <section id="draw-history" className="space-y-4">
          {draws.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <p className="text-sm font-medium text-slate-700">No saved draws yet</p>
              <p className="text-xs text-slate-500 mt-1">
                Spin the Lucky Draw and winners will automatically be logged here.
              </p>
            </div>
          ) : (
            draws.map((draw) => (
              <div
                key={draw.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">{draw.title}</h3>
                    <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      {formatDate(draw.createdAt)} · Pool: {draw.poolSize} · Winners:{' '}
                      {draw.winnerCount}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => copyText(draw.winnerEmails.join(', '), `hist-${draw.id}`)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F172A] text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
                    >
                      {copiedKey === `hist-${draw.id}` ? 'Copied' : 'Copy Emails'}
                    </button>
                    {confirmDeleteDrawId === draw.id ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleDeleteDraw(draw.id)}
                          className="text-xs font-semibold text-red-600 cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDrawId(null)}
                          className="text-xs text-slate-500 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDrawId(draw.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Delete draw"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {draw.winnerNames.map((name, i) => {
                    const email = draw.winnerEmails[i] || '';
                    return (
                      <div
                        key={`${draw.id}-${i}`}
                        className="p-3 rounded-xl bg-[#F3F6FB] border border-slate-200"
                      >
                        <p className="text-xs font-mono font-semibold text-amber-700 tabular-nums">
                          #{i + 1} · {draw.winnerTickets[i] || ''}
                        </p>
                        <p className="text-sm font-bold text-slate-900 mt-0.5">{name}</p>
                        <p className="text-xs font-mono text-slate-600 truncate">
                          {showEmails ? email : maskEmail(email)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </section>
      )}

      {/* TAB 4: SETTINGS */}
      {activeTab === 'settings' && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden max-w-2xl shadow-sm">
          <div className="px-6 py-4 bg-[#0F172A] text-white">
            <h2 className="text-base font-bold">Giveaway Settings</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Update the title, prize, or your YouTube and Facebook links.
            </p>
          </div>

          <form onSubmit={handleSaveSettings} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  required
                  maxLength={ENTRY_LIMITS.titleMax}
                  value={settingsForm.campaignTitle}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, campaignTitle: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Prize Name
                </label>
                <input
                  type="text"
                  required
                  maxLength={ENTRY_LIMITS.titleMax}
                  value={settingsForm.prizeName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, prizeName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                YouTube Channel Link
              </label>
              <input
                type="url"
                maxLength={ENTRY_LIMITS.urlMax}
                value={settingsForm.youtubeChannelUrl}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, youtubeChannelUrl: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                YouTube Video Link
              </label>
              <input
                type="url"
                maxLength={ENTRY_LIMITS.urlMax}
                value={settingsForm.youtubeVideoUrl}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, youtubeVideoUrl: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Facebook Page Link
              </label>
              <input
                type="url"
                maxLength={ENTRY_LIMITS.urlMax}
                value={settingsForm.facebookPageUrl}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, facebookPageUrl: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Default Winner Count
                </label>
                <input
                  type="number"
                  min={1}
                  max={ENTRY_LIMITS.maxWinnersPerDraw}
                  value={settingsForm.defaultWinnerCount}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      defaultWinnerCount: Math.max(1, parseInt(e.target.value, 10) || 5),
                    })
                  }
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#F3F6FB] border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:bg-white focus:outline-none focus:border-blue-600"
                />
              </div>

              <label className="flex items-center gap-3 pt-5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={settingsForm.registrationOpen}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, registrationOpen: e.target.checked })
                  }
                  className="h-4 w-4 rounded accent-emerald-600 cursor-pointer"
                />
                <span className="text-sm font-medium text-slate-800">Accepting Entries</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-2.5 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold hover:bg-amber-300 cursor-pointer"
            >
              {savingSettings ? 'Saving...' : 'Save Settings'}
            </button>
          </form>
        </section>
      )}

      {/* CSV Preview Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="max-w-3xl w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#0F172A] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold">CSV File Preview</h3>
                <p className="text-xs text-slate-300 font-mono tabular-nums mt-0.5">
                  {entries.length} users · {showEmails ? 'Emails shown' : 'Emails masked on screen'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
                aria-label="Close CSV preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6">
              <pre className="p-4 rounded-xl bg-[#0F172A] text-slate-100 text-xs font-mono overflow-x-auto max-h-80 leading-relaxed">
                {csvPreviewMaskedContent}
              </pre>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowEmails((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {showEmails ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showEmails ? 'Hide Emails' : 'Show Emails'}
              </button>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => copyText(csvContent, 'csv-raw')}
                  className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-100 cursor-pointer"
                >
                  {copiedKey === 'csv-raw' ? 'Copied' : 'Copy CSV'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadFullCsv}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Download Full CSV
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
