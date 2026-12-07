import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  LogOut,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ESSAY_PROMPTS, SHORT_ANSWER_PROMPTS } from '../lib/examPrompts.ts';
import { EXCEL_STUDY_CASES } from '../lib/excelEngine.ts';
import { MCQ_BANK } from '../lib/examBank.ts';
import {
  buildSubmissionsCsv,
  deleteSubmissionFromFirestore,
  fetchAdminDashboardFromFirestore,
  markSubmissionsSyncedInFirestore,
  saveInterviewInFirestore,
  saveWorkspaceConfigInFirestore,
  updateValidationInFirestore,
  verifyStaticAdminCredentials,
} from '../lib/firestoreDb.ts';
import {
  createRecruitmentSpreadsheet,
  googleSignIn,
  logoutGoogle,
  syncSubmissionsToGoogleSheet,
  verifySpreadsheetMetadata,
} from '../lib/googleWorkspace.ts';
import type {
  CandidateSubmission,
  InterviewAssessment,
  InterviewCriteria,
  InterviewRecommendation,
  McqQuestionServer,
  RecommendationStatus,
  ValidationStatus,
  WorkspaceConfig,
} from '../types/recruitment.ts';
import { ConfirmActionModal } from './ConfirmActionModal.tsx';
import { InteractiveExcelWorkspace } from './InteractiveExcelWorkspace.tsx';

type AdminSubTab = 'laporan' | 'interview' | 'spreadsheet' | 'bank_soal';
type InterviewFilter = 'ALL' | 'BELUM_INTERVIEW' | 'SUDAH_INTERVIEW' | 'DIREKOMENDASIKAN';

const INTERVIEW_CRITERIA_META: Array<{
  key: keyof InterviewCriteria;
  label: string;
  hint: string;
}> = [
  {
    key: 'komunikasiEtika',
    label: 'Komunikasi, Sikap & Empati Pelayanan',
    hint: 'Kejelasan bicara, kesopanan, keramahan kepada pasien & keluarga.',
  },
  {
    key: 'kejujuranIntegritas',
    label: 'Kejujuran & Integritas Pengelolaan Kas',
    hint: 'Transparansi menangani uang tunai, selisih kas, dan kepatuhan SOP.',
  },
  {
    key: 'penguasaanKeuangan',
    label: 'Pemahaman Tugas Keuangan / Kasir RS',
    hint: 'Pengetahuan transaksi tunai/EDC/QRIS, kuitansi, dan rekonsiliasi shift.',
  },
  {
    key: 'ketahananTekanan',
    label: 'Kesiapan Shift & Ketahanan Tekanan Antrean',
    hint: 'Kesiapan kerja shift malam/IGD dan ketenangan saat antrean padat.',
  },
  {
    key: 'motivasiLoyalitas',
    label: 'Motivasi Kerja & Komitmen di RSU Trimedika',
    hint: 'Keseriusan bekerja jangka panjang dan keselarasan nilai pelayanan RS.',
  },
];

const RATING_LABELS: Record<number, string> = {
  1: '1 Kurang',
  2: '2 Cukup',
  3: '3 Baik',
  4: '4 Sangat Baik',
  5: '5 Istimewa',
};

function formatInterviewRecLabel(rec: InterviewRecommendation): string {
  switch (rec) {
    case 'DIREKOMENDASIKAN':
      return 'Direkomendasikan';
    case 'CADANGAN':
      return 'Cadangan';
    case 'TIDAK_DIREKOMENDASIKAN':
      return 'Tidak Direkomendasikan';
    default:
      return 'Belum Interview';
  }
}

function interviewRecTextClass(rec: InterviewRecommendation): string {
  switch (rec) {
    case 'DIREKOMENDASIKAN':
      return 'text-emerald-700';
    case 'CADANGAN':
      return 'text-amber-700';
    case 'TIDAK_DIREKOMENDASIKAN':
      return 'text-red-700';
    default:
      return 'text-slate-500';
  }
}

function createDraftFromCandidate(
  sub: CandidateSubmission,
  defaultInterviewerEmail: string
): InterviewAssessment {
  const existing = sub.interview;
  const today = new Date().toISOString().slice(0, 10);
  if (existing && existing.conducted) {
    return {
      ...existing,
      interviewDate: existing.interviewDate || today,
      interviewerName: existing.interviewerName || defaultInterviewerEmail,
      criteria: { ...existing.criteria },
    };
  }
  return {
    conducted: false,
    interviewDate: existing?.interviewDate || today,
    interviewerName: existing?.interviewerName || defaultInterviewerEmail,
    criteria: {
      komunikasiEtika: existing?.criteria?.komunikasiEtika || 0,
      kejujuranIntegritas: existing?.criteria?.kejujuranIntegritas || 0,
      penguasaanKeuangan: existing?.criteria?.penguasaanKeuangan || 0,
      ketahananTekanan: existing?.criteria?.ketahananTekanan || 0,
      motivasiLoyalitas: existing?.criteria?.motivasiLoyalitas || 0,
    },
    interviewScore: existing?.interviewScore || 0,
    interviewRecommendation: existing?.interviewRecommendation || 'BELUM_INTERVIEW',
    interviewNotes: existing?.interviewNotes || '',
    updatedAt: existing?.updatedAt || null,
  };
}

interface AdminDashboardProps {
  adminToken: string | null;
  adminUsername: string | null;
  onAdminAuthUpdated: (token: string | null, username: string | null) => void;
  googleUser: User | null;
  googleAccessToken: string | null;
  onGoogleAuthUpdated: (user: User | null, token: string | null) => void;
  refreshSignal?: number;
}

interface PendingConfirmAction {
  title: string;
  description: string;
  items?: string[];
  confirmLabel: string;
  run: () => Promise<void>;
}

export function AdminDashboard({
  adminToken,
  adminUsername,
  onAdminAuthUpdated,
  googleUser,
  googleAccessToken,
  onGoogleAuthUpdated,
  refreshSignal = 0,
}: AdminDashboardProps) {
  const [subTab, setSubTab] = useState<AdminSubTab>('laporan');
  const [submissions, setSubmissions] = useState<CandidateSubmission[]>([]);
  const [workspaceConfig, setWorkspaceConfig] = useState<WorkspaceConfig>({
    spreadsheetId: null,
    spreadsheetUrl: null,
    spreadsheetTitle: null,
    lastSyncedAt: null,
  });
  const [mcqBank, setMcqBank] = useState<McqQuestionServer[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Admin username/password login & initial setup state
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmSetupPassword, setConfirmSetupPassword] = useState('');
  const [isAuthenticating, setIsAuthenticating] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RecommendationStatus>('ALL');
  const [interviewFilter, setInterviewFilter] = useState<InterviewFilter>('ALL');
  const [spreadsheetPreviewTab, setSpreadsheetPreviewTab] = useState<
    'Hasil_Kandidat' | 'Penilaian_Interview'
  >('Hasil_Kandidat');
  const [selectedCandidate, setSelectedCandidate] = useState<CandidateSubmission | null>(null);
  const [interviewTargetId, setInterviewTargetId] = useState<string | null>(null);
  const [interviewDraft, setInterviewDraft] = useState<InterviewAssessment | null>(null);
  const [interviewRecManual, setInterviewRecManual] = useState(false);

  const [linkSheetInput, setLinkSheetInput] = useState('');
  const [customSheetTitle, setCustomSheetTitle] = useState(
    'Database Rekrutmen Staff Keuangan Kasir — RSU Trimedika Ketapang'
  );
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const [overrideStatus, setOverrideStatus] = useState<RecommendationStatus>('LULUS');
  const [overrideNotes, setOverrideNotes] = useState('');

  useEffect(() => {
    if (adminToken) {
      setAuthStatusLoading(false);
      return;
    }
    let cancelled = false;
    setAuthStatusLoading(true);
    fetch('/api/admin/auth-status')
      .then(async (res) => {
        const isJson = res.headers.get('content-type')?.includes('application/json');
        if (!res.ok || !isJson) {
          if (!cancelled) setBackendUnavailable(true);
          return {};
        }
        if (!cancelled) setBackendUnavailable(false);
        return (await res.json()) as { needsSetup?: boolean };
      })
      .then((data: { needsSetup?: boolean }) => {
        if (!cancelled) {
          setNeedsSetup(Boolean(data.needsSetup));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNeedsSetup(false);
          setBackendUnavailable(true);
        }
      })
      .finally(() => {
        if (!cancelled) setAuthStatusLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [adminToken]);

  const isFirestoreMode = adminToken === 'firestore-admin';

  const loadDashboard = useCallback(async () => {
    if (!adminToken) return;
    setIsLoading(true);
    try {
      if (adminToken === 'firestore-admin') {
        if (!googleUser) {
          setMcqBank(MCQ_BANK);
          setSubmissions([]);
          return;
        }
        const fsData = await fetchAdminDashboardFromFirestore();
        setSubmissions(fsData.submissions);
        setWorkspaceConfig(fsData.workspaceConfig);
        setMcqBank(fsData.mcqBank);
        return;
      }

      const res = await fetch('/api/admin/dashboard', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const isJson = res.headers.get('content-type')?.includes('application/json');
      const data = (isJson ? await res.json() : {}) as {
        submissions?: CandidateSubmission[];
        workspaceConfig?: WorkspaceConfig;
        mcqBank?: McqQuestionServer[];
        error?: string;
      };
      if (res.status === 401) {
        onAdminAuthUpdated(null, null);
        throw new Error(data.error || 'Sesi Admin HR berakhir.');
      }
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat data dashboard admin.');
      }
      setSubmissions(data.submissions ?? []);
      if (data.workspaceConfig) setWorkspaceConfig(data.workspaceConfig);
      if (data.mcqBank) setMcqBank(data.mcqBank);
    } catch (err: unknown) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memuat dashboard.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [adminToken, googleUser, onAdminAuthUpdated]);

  useEffect(() => {
    if (adminToken) {
      void loadDashboard();
    }
  }, [adminToken, googleUser, refreshSignal, loadDashboard]);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerMessage(null);
    if (needsSetup && loginPassword !== confirmSetupPassword) {
      setBannerMessage({
        type: 'error',
        text: 'Konfirmasi password tidak cocok.',
      });
      return;
    }

    setIsAuthenticating(true);
    try {
      if (!backendUnavailable) {
        const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/login';
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: loginUsername.trim(),
            password: loginPassword,
          }),
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        if (isJson) {
          const data = (await res.json()) as {
            token?: string;
            username?: string;
            error?: string;
          };
          if (!res.ok || !data.token || !data.username) {
            throw new Error(data.error || 'Username atau password Admin HR salah.');
          }
          setLoginPassword('');
          setConfirmSetupPassword('');
          setNeedsSetup(false);
          onAdminAuthUpdated(data.token, data.username);
          return;
        }
      }

      const validStatic = await verifyStaticAdminCredentials(loginUsername, loginPassword);
      if (!validStatic) {
        throw new Error('Username atau password Admin HR salah.');
      }
      setLoginPassword('');
      setConfirmSetupPassword('');
      setNeedsSetup(false);
      onAdminAuthUpdated('firestore-admin', loginUsername.trim());
    } catch (err: unknown) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Autentikasi gagal.',
      });
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleAdminLogout = async () => {
    onAdminAuthUpdated(null, null);
    setSubmissions([]);
    setSelectedCandidate(null);
    setInterviewTargetId(null);
    setInterviewDraft(null);
  };

  const handleConnectGoogleSheets = async () => {
    setBannerMessage(null);
    try {
      const result = await googleSignIn();
      if (result) {
        onGoogleAuthUpdated(result.user, result.accessToken);
      }
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : String(err);
      if (rawMessage.includes('auth/unauthorized-domain')) {
        setBannerMessage({
          type: 'error',
          text: `Domain "${window.location.hostname}" belum ditambahkan di Firebase Console → Authentication → Settings → Authorized domains.`,
        });
      } else {
        setBannerMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Gagal menghubungkan akun Google.',
        });
      }
    }
  };

  const handleDisconnectGoogleSheets = async () => {
    await logoutGoogle();
    onGoogleAuthUpdated(null, null);
  };

  const requestCreateSpreadsheet = () => {
    if (!adminToken || !googleAccessToken) return;
    setPendingConfirm({
      title: 'Buat Database Google Spreadsheet Baru?',
      description:
        'Aplikasi akan membuat file Google Spreadsheet baru di Google Drive Anda dengan 4 tab worksheet (Hasil_Kandidat, Evaluasi_Kepribadian, Tes_Excel_5_Kasus, Penilaian_Interview) dan langsung mengisi seluruh data kandidat yang ada.',
      confirmLabel: 'Buat & Sinkronkan Spreadsheet',
      run: async () => {
        setIsSyncing(true);
        try {
          const created = await createRecruitmentSpreadsheet(googleAccessToken, customSheetTitle);
          if (submissions.length > 0) {
            await syncSubmissionsToGoogleSheet(
              googleAccessToken,
              created.spreadsheetId,
              submissions
            );
          }
          const syncedAt = new Date().toISOString();
          if (isFirestoreMode) {
            await saveWorkspaceConfigInFirestore({
              spreadsheetId: created.spreadsheetId,
              spreadsheetUrl: created.spreadsheetUrl,
              spreadsheetTitle: created.spreadsheetTitle,
              lastSyncedAt: syncedAt,
            });
            await markSubmissionsSyncedInFirestore(
              submissions.map((s) => s.id),
              syncedAt
            );
          } else {
            await fetch('/api/admin/spreadsheet/config', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${adminToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                spreadsheetId: created.spreadsheetId,
                spreadsheetUrl: created.spreadsheetUrl,
                spreadsheetTitle: created.spreadsheetTitle,
                lastSyncedAt: syncedAt,
              }),
            });
            if (submissions.length > 0) {
              await fetch('/api/admin/submissions/mark-synced', {
                method: 'POST',
                headers: {
                  Authorization: `Bearer ${adminToken}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  ids: submissions.map((s) => s.id),
                  syncedAt,
                }),
              });
            }
          }
          await loadDashboard();
          setBannerMessage({
            type: 'success',
            text: `Database Google Spreadsheet "${created.spreadsheetTitle}" berhasil dibuat dan disinkronkan.`,
          });
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleLinkExistingSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken || !googleAccessToken || !linkSheetInput.trim()) return;
    setIsSyncing(true);
    setBannerMessage(null);
    try {
      const cleanedId = linkSheetInput.includes('/spreadsheets/d/')
        ? linkSheetInput.split('/spreadsheets/d/')[1].split('/')[0]
        : linkSheetInput.trim();
      const meta = await verifySpreadsheetMetadata(googleAccessToken, cleanedId);
      if (isFirestoreMode) {
        await saveWorkspaceConfigInFirestore({
          spreadsheetId: meta.spreadsheetId,
          spreadsheetUrl: meta.spreadsheetUrl,
          spreadsheetTitle: meta.properties.title,
          lastSyncedAt: workspaceConfig.lastSyncedAt ?? null,
        });
      } else {
        await fetch('/api/admin/spreadsheet/config', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            spreadsheetId: meta.spreadsheetId,
            spreadsheetUrl: meta.spreadsheetUrl,
            spreadsheetTitle: meta.properties.title,
          }),
        });
      }
      setLinkSheetInput('');
      await loadDashboard();
      setBannerMessage({
        type: 'success',
        text: `Berhasil menghubungkan Spreadsheet "${meta.properties.title}".`,
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghubungkan Spreadsheet ID.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const requestSyncSpreadsheet = () => {
    if (!adminToken || !googleAccessToken || !workspaceConfig.spreadsheetId) return;
    setPendingConfirm({
      title: 'Sinkronkan Data ke Google Sheets?',
      description: `Aksi ini akan memperbarui ${submissions.length} baris kandidat ke Google Spreadsheet "${workspaceConfig.spreadsheetTitle ?? workspaceConfig.spreadsheetId}".`,
      confirmLabel: 'Sinkronkan Sekarang',
      run: async () => {
        setIsSyncing(true);
        try {
          await syncSubmissionsToGoogleSheet(
            googleAccessToken,
            workspaceConfig.spreadsheetId!,
            submissions
          );
          const syncedAt = new Date().toISOString();
          if (isFirestoreMode) {
            await markSubmissionsSyncedInFirestore(
              submissions.map((s) => s.id),
              syncedAt
            );
            await saveWorkspaceConfigInFirestore({
              ...workspaceConfig,
              lastSyncedAt: syncedAt,
            });
          } else {
            await fetch('/api/admin/submissions/mark-synced', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${adminToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                ids: submissions.map((s) => s.id),
                syncedAt,
              }),
            });
          }
          await loadDashboard();
          setBannerMessage({
            type: 'success',
            text: `${submissions.length} data kandidat berhasil disinkronkan ke Google Sheets.`,
          });
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const openInterviewEditor = useCallback(
    (sub: CandidateSubmission, switchToTab = true) => {
      setInterviewTargetId(sub.id);
      setInterviewDraft(createDraftFromCandidate(sub, adminUsername || 'Admin HR'));
      setInterviewRecManual(Boolean(sub.interview?.conducted));
      if (switchToTab) {
        setSelectedCandidate(null);
        setSubTab('interview');
      }
    },
    [adminUsername]
  );

  const updateDraftCriterion = (key: keyof InterviewCriteria, rating: number) => {
    setInterviewDraft((prev) => {
      if (!prev) return prev;
      const nextCriteria = { ...prev.criteria, [key]: rating };
      const totalStars =
        nextCriteria.komunikasiEtika +
        nextCriteria.kejujuranIntegritas +
        nextCriteria.penguasaanKeuangan +
        nextCriteria.ketahananTekanan +
        nextCriteria.motivasiLoyalitas;
      const nextScore = Math.round((totalStars / 25) * 100);
      const autoRec: InterviewRecommendation =
        totalStars === 0
          ? 'BELUM_INTERVIEW'
          : nextScore >= 75
            ? 'DIREKOMENDASIKAN'
            : nextScore >= 60
              ? 'CADANGAN'
              : 'TIDAK_DIREKOMENDASIKAN';

      return {
        ...prev,
        conducted: totalStars > 0,
        criteria: nextCriteria,
        interviewScore: nextScore,
        interviewRecommendation: interviewRecManual ? prev.interviewRecommendation : autoRec,
      };
    });
  };

  const handleSaveInterview = async (targetSub: CandidateSubmission) => {
    if (!adminToken || !interviewDraft) return;
    setIsSyncing(true);
    setBannerMessage(null);
    try {
      const totalStars =
        interviewDraft.criteria.komunikasiEtika +
        interviewDraft.criteria.kejujuranIntegritas +
        interviewDraft.criteria.penguasaanKeuangan +
        interviewDraft.criteria.ketahananTekanan +
        interviewDraft.criteria.motivasiLoyalitas;

      const payload: Partial<InterviewAssessment> = {
        ...interviewDraft,
        conducted: totalStars > 0,
      };

      let updatedSub: CandidateSubmission | undefined;
      if (isFirestoreMode) {
        updatedSub = await saveInterviewInFirestore(targetSub, {
          conducted: totalStars > 0,
          interviewDate: interviewDraft.interviewDate,
          interviewerName: interviewDraft.interviewerName,
          criteria: interviewDraft.criteria,
          interviewRecommendation: interviewDraft.interviewRecommendation,
          interviewNotes: interviewDraft.interviewNotes,
        });
      } else {
        const res = await fetch(`/api/admin/submissions/${targetSub.id}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ interview: payload }),
        });
        const data = (await res.json()) as {
          submission?: CandidateSubmission;
          error?: string;
        };
        if (!res.ok || !data.submission) {
          throw new Error(data.error || 'Gagal menyimpan penilaian interview.');
        }
        updatedSub = data.submission;
      }

      if (selectedCandidate?.id === targetSub.id) {
        setSelectedCandidate(updatedSub);
      }
      setInterviewDraft(
        createDraftFromCandidate(updatedSub, adminUsername || 'Admin HR')
      );
      await loadDashboard();
      setBannerMessage({
        type: 'success',
        text: `Penilaian interview HR untuk ${targetSub.fullName} berhasil disimpan (Skor Gabungan: ${updatedSub.finalCombinedScore ?? '-'}).`,
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menyimpan penilaian interview.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleResetInterview = async (targetSub: CandidateSubmission) => {
    if (!adminToken) return;
    setIsSyncing(true);
    setBannerMessage(null);
    try {
      let updatedSub: CandidateSubmission | undefined;
      if (isFirestoreMode) {
        updatedSub = await saveInterviewInFirestore(targetSub, {
          conducted: false,
          interviewDate: '',
          interviewerName: '',
          criteria: {
            komunikasiEtika: 0,
            kejujuranIntegritas: 0,
            penguasaanKeuangan: 0,
            ketahananTekanan: 0,
            motivasiLoyalitas: 0,
          },
          interviewRecommendation: 'BELUM_INTERVIEW',
          interviewNotes: '',
        });
      } else {
        const res = await fetch(`/api/admin/submissions/${targetSub.id}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            interview: {
              conducted: false,
              interviewDate: '',
              interviewerName: '',
              criteria: {
                komunikasiEtika: 0,
                kejujuranIntegritas: 0,
                penguasaanKeuangan: 0,
                ketahananTekanan: 0,
                motivasiLoyalitas: 0,
              },
              interviewRecommendation: 'BELUM_INTERVIEW',
              interviewNotes: '',
            },
          }),
        });
        const data = (await res.json()) as { submission?: CandidateSubmission; error?: string };
        if (!res.ok || !data.submission) {
          throw new Error(data.error || 'Gagal mereset nilai interview.');
        }
        updatedSub = data.submission;
      }
      setInterviewDraft(
        createDraftFromCandidate(updatedSub, adminUsername || 'Admin HR')
      );
      setInterviewRecManual(false);
      await loadDashboard();
      setBannerMessage({
        type: 'success',
        text: `Penilaian interview ${targetSub.fullName} dikembalikan ke status Belum Interview.`,
      });
    } catch (err: unknown) {
      setBannerMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mereset interview.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveOverride = async () => {
    if (!adminToken || !selectedCandidate) return;
    const statusMap: Record<RecommendationStatus, ValidationStatus> = {
      LULUS: 'TERVALIDASI_LULUS',
      DIPERTIMBANGKAN: 'TERVALIDASI_CADANGAN',
      TIDAK_LULUS: 'TERVALIDASI_TIDAK_LULUS',
    };
    setIsSyncing(true);
    try {
      if (isFirestoreMode) {
        const updated = await updateValidationInFirestore(selectedCandidate, {
          recommendation: overrideStatus,
          validationStatus: statusMap[overrideStatus],
          validatedBy: googleUser?.email || adminUsername || 'Admin HR',
          adminNotes: overrideNotes,
        });
        setSelectedCandidate(updated);
      } else {
        const res = await fetch(`/api/admin/submissions/${selectedCandidate.id}`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${adminToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recommendation: overrideStatus,
            validationStatus: statusMap[overrideStatus],
            adminNotes: overrideNotes,
          }),
        });
        const data = (await res.json()) as { submission?: CandidateSubmission };
        if (data.submission) {
          setSelectedCandidate(data.submission);
        }
      }
      await loadDashboard();
      setBannerMessage({
        type: 'success',
        text: `Status validasi ${selectedCandidate.fullName} berhasil diperbarui.`,
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteCandidate = async (sub: CandidateSubmission) => {
    if (!adminToken) return;
    setPendingConfirm({
      title: `Hapus Data Ujian ${sub.fullName}?`,
      description: `Menghapus entri ujian (${sub.phone} / ${sub.email}) memungkinkan kandidat mengikuti ujian ulang.`,
      confirmLabel: 'Hapus Entri',
      run: async () => {
        setIsSyncing(true);
        try {
          if (isFirestoreMode) {
            await deleteSubmissionFromFirestore(sub);
          } else {
            await fetch(`/api/admin/submissions/${sub.id}`, {
              method: 'DELETE',
              headers: { Authorization: `Bearer ${adminToken}` },
            });
          }
          if (selectedCandidate?.id === sub.id) setSelectedCandidate(null);
          await loadDashboard();
          setBannerMessage({
            type: 'success',
            text: `Data ujian ${sub.fullName} telah dihapus.`,
          });
        } finally {
          setIsSyncing(false);
        }
      },
    });
  };

  const handleDownloadCsv = async () => {
    if (!adminToken) return;
    let blob: Blob;
    if (isFirestoreMode) {
      blob = new Blob([buildSubmissionsCsv(submissions)], {
        type: 'text/csv;charset=utf-8;',
      });
    } else {
      const res = await fetch('/api/admin/export-csv', {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      blob = await res.blob();
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rekrutmen-rsu-trimedika-ketapang.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      const matchStatus = statusFilter === 'ALL' || s.recommendation === statusFilter;
      const matchSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [submissions, searchQuery, statusFilter]);

  const filteredInterviewSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      const conducted = Boolean(s.interview?.conducted);
      const rec = s.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW';
      const matchInterview =
        interviewFilter === 'ALL'
          ? true
          : interviewFilter === 'BELUM_INTERVIEW'
            ? !conducted
            : interviewFilter === 'SUDAH_INTERVIEW'
              ? conducted
              : rec === 'DIREKOMENDASIKAN';
      const matchSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q);
      return matchInterview && matchSearch;
    });
  }, [submissions, searchQuery, interviewFilter]);

  const activeInterviewCandidate = useMemo(() => {
    if (!interviewTargetId) return null;
    return submissions.find((s) => s.id === interviewTargetId) ?? null;
  }, [submissions, interviewTargetId]);

  const kpiStats = useMemo(() => {
    const total = submissions.length;
    const passed = submissions.filter((s) => s.recommendation === 'LULUS').length;
    const avgScore = total
      ? Math.round(submissions.reduce((acc, s) => acc + s.totalWeightedScore, 0) / total)
      : 0;
    const avgExcel = total
      ? Math.round(submissions.reduce((acc, s) => acc + s.excelScore, 0) / total)
      : 0;
    const interviewedCount = submissions.filter((s) => s.interview?.conducted).length;
    const recommendedInterviewCount = submissions.filter(
      (s) => s.interview?.interviewRecommendation === 'DIREKOMENDASIKAN'
    ).length;
    const syncedCount = submissions.filter((s) => s.sheetSynced).length;
    return {
      total,
      passed,
      avgScore,
      avgExcel,
      interviewedCount,
      recommendedInterviewCount,
      syncedCount,
    };
  }, [submissions]);

  if (!adminToken) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-7">
          <img
            src="./assets/aistudio/LOGO_RSUTK_HD_807e4ad8.png"
            alt="Logo RSU Trimedika Ketapang"
            className="mx-auto h-16 w-auto object-contain"
          />
          <h1 className="mt-4 text-center text-xl font-bold tracking-tight text-slate-900">
            {needsSetup ? 'Pengaturan Awal Admin HR' : 'Login Admin HR'}
          </h1>
          <p className="mt-1.5 text-center text-xs leading-relaxed text-slate-600">
            {needsSetup
              ? 'Buat username dan password Admin HR untuk mengakses laporan seleksi dan penilaian interview.'
              : 'Masukkan username dan password Admin HR RSU Trimedika Ketapang.'}
          </p>

          {backendUnavailable && (
            <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-800">
              Mode Database Cloud Aktif (Firebase Firestore). Masukkan username & password Admin HR untuk mengakses laporan seleksi dan penilaian interview.
            </div>
          )}

          {bannerMessage && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {bannerMessage.text}
            </div>
          )}

          {authStatusLoading ? (
            <div className="mt-6 space-y-3">
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
              <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
            </div>
          ) : (
            <form onSubmit={handleAdminAuthSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-xs font-medium text-slate-700"
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={loginUsername}
                  onChange={(e) => setLoginUsername(e.target.value)}
                  placeholder="Masukkan username admin"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  autoComplete={needsSetup ? 'new-password' : 'current-password'}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="Masukkan password"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              {needsSetup && (
                <div>
                  <label
                    htmlFor="admin-password-confirm"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Konfirmasi Password
                  </label>
                  <input
                    id="admin-password-confirm"
                    type="password"
                    required
                    autoComplete="new-password"
                    value={confirmSetupPassword}
                    onChange={(e) => setConfirmSetupPassword(e.target.value)}
                    placeholder="Ulangi password"
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isAuthenticating}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
              >
                {isAuthenticating
                  ? 'Memproses...'
                  : needsSetup
                    ? 'Simpan & Masuk Admin HR'
                    : 'Masuk Console Admin HR'}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 space-y-6">
      {/* Top Admin Workspace Control Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">
              Admin HR RSU Trimedika Ketapang · {adminUsername}
              {googleUser?.email ? ` · Google Sheets: ${googleUser.email}` : ''}
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-slate-900">
              Laporan Seleksi Staff Keuangan / Kasir & Penilaian Interview
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            {isFirestoreMode && !googleUser && (
              <button
                type="button"
                onClick={() => void handleConnectGoogleSheets()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Verifikasi Akses Firestore (Google)
              </button>
            )}
            {workspaceConfig.spreadsheetId && (
              <>
                {googleAccessToken && (
                  <button
                    type="button"
                    onClick={requestSyncSpreadsheet}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    Sinkronkan Sheets
                  </button>
                )}
                <a
                  href={
                    workspaceConfig.spreadsheetUrl ??
                    `https://docs.google.com/spreadsheets/d/${workspaceConfig.spreadsheetId}/edit`
                  }
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Buka Google Sheets
                </a>
              </>
            )}

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>

            <button
              type="button"
              onClick={() => void handleAdminLogout()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Keluar
            </button>
          </div>
        </div>

        {/* Optional Google Spreadsheet Sync Strip / Firestore Verification */}
        {isFirestoreMode && !googleUser ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-amber-100 bg-amber-50/70 -mx-5 -mb-5 rounded-b-xl px-5 py-3.5 text-xs text-amber-900">
            <span>
              <strong>Verifikasi Admin Firestore:</strong> Klik tombol di kanan dengan akun Google terotorisasi (<span className="font-mono">nahdiyatulummah31@gmail.com</span>) untuk membuka data kandidat & penilaian interview di Firebase Firestore.
            </span>
            <button
              type="button"
              onClick={() => void handleConnectGoogleSheets()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Verifikasi Google Sekarang
            </button>
          </div>
        ) : !googleAccessToken ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs text-slate-600">
            <span>
              {workspaceConfig.spreadsheetId ? (
                <>
                  Database Spreadsheet:{' '}
                  <strong className="text-slate-800">{workspaceConfig.spreadsheetTitle}</strong> ·{' '}
                  Hubungkan Google untuk menyinkronkan pembaruan ke Google Sheets.
                </>
              ) : (
                'Opsional: Hubungkan akun Google Anda jika ingin membuat & menyinkronkan data ke Google Sheets.'
              )}
            </span>
            <button
              type="button"
              onClick={() => void handleConnectGoogleSheets()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Hubungkan Google Sheets
            </button>
          </div>
        ) : !workspaceConfig.spreadsheetId ? (
          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-slate-100 pt-5 lg:grid-cols-12">
            <div className="lg:col-span-7 flex flex-wrap items-center gap-3">
              <input
                type="text"
                value={customSheetTitle}
                onChange={(e) => setCustomSheetTitle(e.target.value)}
                placeholder="Nama file Google Spreadsheet"
                className="min-w-[260px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={requestCreateSpreadsheet}
                disabled={isSyncing}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Buat Database Spreadsheet Baru
              </button>
            </div>

            <form
              onSubmit={handleLinkExistingSheet}
              className="lg:col-span-5 flex items-center gap-2"
            >
              <input
                type="text"
                value={linkSheetInput}
                onChange={(e) => setLinkSheetInput(e.target.value)}
                placeholder="Atau tempel URL / ID Spreadsheet yang sudah ada"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSyncing || !linkSheetInput.trim()}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
              >
                Hubungkan
              </button>
            </form>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>
              Database Aktif:{' '}
              <strong className="text-slate-800">{workspaceConfig.spreadsheetTitle}</strong> · ID:{' '}
              <span className="font-mono">{workspaceConfig.spreadsheetId}</span>
            </span>
            <div className="flex items-center gap-3">
              <span>
                {workspaceConfig.lastSyncedAt
                  ? `Terakhir sinkron: ${new Date(workspaceConfig.lastSyncedAt).toLocaleString('id-ID')}`
                  : 'Belum pernah disinkronkan ke Google Sheets'}
              </span>
              <button
                type="button"
                onClick={() => void handleDisconnectGoogleSheets()}
                className="text-slate-500 underline hover:text-slate-800"
              >
                Putuskan Google
              </button>
            </div>
          </div>
        )}
      </div>

      {bannerMessage && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-xs ${
            bannerMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="font-medium underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* 4-Column KPI Summary */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total Kandidat Ujian</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpiStats.total}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            Lulus tes tertulis: {kpiStats.passed} kandidat
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Rata-rata Skor Tes & Excel</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpiStats.avgScore}
          </div>
          <div className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
            Rata-rata Excel (5 Kasus): {kpiStats.avgExcel}%
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Penilaian Interview HR</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700">
            {kpiStats.interviewedCount}/{kpiStats.total}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            {kpiStats.recommendedInterviewCount} direkomendasikan HR
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Sinkron Google Sheets</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {kpiStats.syncedCount}/{kpiStats.total}
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            Tersimpan di 4 tab Spreadsheet
          </div>
        </div>
      </div>

      {/* Sub-view Tabs & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {[
            { id: 'laporan' as const, label: 'Laporan Hasil Kandidat' },
            {
              id: 'interview' as const,
              label: `Penilaian Interview HR (${kpiStats.interviewedCount}/${kpiStats.total})`,
            },
            { id: 'spreadsheet' as const, label: 'Tabel Database Spreadsheet' },
            { id: 'bank_soal' as const, label: `Kunci Jawaban ${mcqBank.length || 40} PG` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                subTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {subTab !== 'bank_soal' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, no HP, email..."
                className="w-64 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
              />
            </div>

            {subTab === 'interview' ? (
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  { id: 'ALL' as const, label: 'Semua' },
                  { id: 'BELUM_INTERVIEW' as const, label: 'Belum Interview' },
                  { id: 'SUDAH_INTERVIEW' as const, label: 'Sudah Interview' },
                  { id: 'DIREKOMENDASIKAN' as const, label: 'Direkomendasikan' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setInterviewFilter(f.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      interviewFilter === f.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                {[
                  { id: 'ALL' as const, label: 'Semua' },
                  { id: 'LULUS' as const, label: 'Lulus' },
                  { id: 'DIPERTIMBANGKAN' as const, label: 'Cadangan' },
                  { id: 'TIDAK_LULUS' as const, label: 'Tidak Lulus' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      statusFilter === f.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sub-view 1: Admin Candidate Report Table */}
      {subTab === 'laporan' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {isLoading ? (
            <div className="space-y-3 p-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-11 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="p-12 text-center">
              <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300" />
              <h3 className="mt-3 text-sm font-semibold text-slate-900">
                Belum Ada Data Kandidat
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Kandidat yang mengisi data diri dan menyelesaikan ujian akan otomatis dinilai dan muncul di laporan ini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-3 font-semibold">Kandidat & Kontak</th>
                    <th className="px-4 py-3 text-right font-semibold">PG</th>
                    <th className="px-4 py-3 text-right font-semibold">Excel</th>
                    <th className="px-4 py-3 text-right font-semibold">Kepribadian</th>
                    <th className="px-4 py-3 text-right font-semibold">Skor Tes</th>
                    <th className="px-4 py-3 text-right font-semibold">Interview</th>
                    <th className="px-4 py-3 text-right font-semibold">Gabungan</th>
                    <th className="px-4 py-3 font-semibold">Status Tes</th>
                    <th className="px-4 py-3 font-semibold">Sheets</th>
                    <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSubmissions.map((sub) => (
                    <tr
                      key={sub.id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">{sub.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-500">
                          {sub.phone} · {sub.email}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {sub.mcqCorrectCount}/{sub.mcqTotalQuestions} ({sub.mcqScore}%)
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {sub.excelScore}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900">
                        {Math.round((sub.shortAnswerScore + sub.essayScore) / 2)}%
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {sub.totalWeightedScore}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {sub.interview?.conducted ? (
                          <span className="font-semibold text-emerald-700">
                            {sub.interview.interviewScore}
                          </span>
                        ) : (
                          <span className="text-slate-400">Belum</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                        {sub.finalCombinedScore !== null ? sub.finalCombinedScore : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`font-semibold ${
                            sub.recommendation === 'LULUS'
                              ? 'text-emerald-700'
                              : sub.recommendation === 'DIPERTIMBANGKAN'
                                ? 'text-amber-700'
                                : 'text-red-700'
                          }`}
                        >
                          {sub.recommendation === 'LULUS'
                            ? 'Lulus'
                            : sub.recommendation === 'DIPERTIMBANGKAN'
                              ? 'Dipertimbangkan'
                              : 'Tidak Lulus'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            sub.sheetSynced
                              ? 'font-medium text-emerald-700'
                              : 'text-slate-500'
                          }
                        >
                          {sub.sheetSynced ? 'Tersinkron' : 'Menunggu'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openInterviewEditor(sub, true)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            {sub.interview?.conducted ? 'Edit Interview' : 'Nilai Interview'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCandidate(sub);
                              setOverrideStatus(sub.recommendation);
                              setOverrideNotes(sub.adminNotes);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Detail
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteCandidate(sub)}
                            title="Hapus Data Kandidat"
                            className="inline-flex items-center rounded border border-slate-200 bg-white p-1 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Sub-view 2: Penilaian Interview HR */}
      {subTab === 'interview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Pane: Candidate Queue */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
              <h2 className="text-xs font-semibold text-slate-900">
                Daftar Kandidat Wawancara ({filteredInterviewSubmissions.length})
              </h2>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Pilih kandidat untuk mengisi atau memperbarui skor penilaian interview HR.
              </p>
            </div>

            {isLoading ? (
              <div className="space-y-2 p-4">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-14 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            ) : filteredInterviewSubmissions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Tidak ada kandidat yang sesuai filter wawancara saat ini.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                {filteredInterviewSubmissions.map((sub) => {
                  const isActive = activeInterviewCandidate?.id === sub.id;
                  const rec = sub.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW';
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => openInterviewEditor(sub, false)}
                      className={`w-full px-4 py-3 text-left transition-colors ${
                        isActive ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-900">
                            {sub.fullName}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                            {sub.phone} · {sub.email}
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <div className="text-xs font-bold text-slate-900">
                            {sub.finalCombinedScore !== null
                              ? `Gabungan ${sub.finalCombinedScore}`
                              : `Tes ${sub.totalWeightedScore}`}
                          </div>
                          <div className={`text-[11px] font-medium ${interviewRecTextClass(rec)}`}>
                            {sub.interview?.conducted
                              ? `Interview ${sub.interview.interviewScore} · ${formatInterviewRecLabel(rec)}`
                              : 'Belum Interview'}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Pane: Interactive HR Interview Rubric Form */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
            {!activeInterviewCandidate || !interviewDraft ? (
              <div className="flex min-h-[380px] flex-col items-center justify-center text-center">
                <ClipboardCheck className="h-10 w-10 text-slate-300" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">
                  Pilih Kandidat untuk Penilaian Interview HR
                </h3>
                <p className="mt-1 max-w-sm text-xs text-slate-500">
                  Klik salah satu nama kandidat di panel sebelah kiri atau tekan tombol Nilai Interview pada tabel laporan.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
                  <div>
                    <p className="font-mono text-[11px] text-slate-500">
                      {activeInterviewCandidate.id} · {activeInterviewCandidate.phone} ·{' '}
                      {activeInterviewCandidate.email}
                    </p>
                    <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                      {activeInterviewCandidate.fullName}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Skor Tes Tertulis & Excel:{' '}
                      <strong className="font-mono tabular-nums text-slate-900">
                        {activeInterviewCandidate.totalWeightedScore} / 100
                      </strong>{' '}
                      ({activeInterviewCandidate.recommendation})
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCandidate(activeInterviewCandidate);
                      setOverrideStatus(activeInterviewCandidate.recommendation);
                      setOverrideNotes(activeInterviewCandidate.adminNotes);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Lihat Hasil Tes
                  </button>
                </div>

                {/* Interview Metadata */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Tanggal Interview
                    </label>
                    <input
                      type="date"
                      value={interviewDraft.interviewDate}
                      onChange={(e) =>
                        setInterviewDraft({ ...interviewDraft, interviewDate: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Nama / Email Pewawancara HR
                    </label>
                    <input
                      type="text"
                      value={interviewDraft.interviewerName}
                      onChange={(e) =>
                        setInterviewDraft({ ...interviewDraft, interviewerName: e.target.value })
                      }
                      placeholder="Contoh: Tim HR RSU Trimedika"
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>

                {/* 5 Rubric Criteria (1 - 5 scale) */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Rubrik Penilaian Interview (Skala 1–5 per Aspek)
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500">
                      Total:{' '}
                      {interviewDraft.criteria.komunikasiEtika +
                        interviewDraft.criteria.kejujuranIntegritas +
                        interviewDraft.criteria.penguasaanKeuangan +
                        interviewDraft.criteria.ketahananTekanan +
                        interviewDraft.criteria.motivasiLoyalitas}
                      /25 poin
                    </span>
                  </div>

                  {INTERVIEW_CRITERIA_META.map((item) => {
                    const currentVal = interviewDraft.criteria[item.key];
                    return (
                      <div
                        key={item.key}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                            <div className="text-[11px] text-slate-500">{item.hint}</div>
                          </div>
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((score) => (
                              <button
                                key={score}
                                type="button"
                                onClick={() => updateDraftCriterion(item.key, score)}
                                title={RATING_LABELS[score]}
                                className={`h-8 min-w-[36px] rounded-md border px-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                                  currentVal === score
                                    ? 'border-emerald-600 bg-emerald-600 text-white'
                                    : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400 hover:bg-emerald-50'
                                }`}
                              >
                                {score}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Score Preview */}
                <div className="grid grid-cols-1 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/60 p-4 sm:grid-cols-3">
                  <div>
                    <div className="text-[11px] text-slate-600">Skor Tes Tertulis (60%)</div>
                    <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900">
                      {activeInterviewCandidate.totalWeightedScore}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-600">Skor Interview HR (40%)</div>
                    <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-emerald-700">
                      {interviewDraft.interviewScore}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-600">Skor Gabungan Akhir</div>
                    <div className="mt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900">
                      {interviewDraft.conducted
                        ? Math.round(
                            activeInterviewCandidate.totalWeightedScore * 0.6 +
                              interviewDraft.interviewScore * 0.4
                          )
                        : '—'}
                    </div>
                  </div>
                </div>

                {/* Recommendation & Notes */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-5">
                    <label className="block text-xs font-medium text-slate-700">
                      Rekomendasi Hasil Interview
                    </label>
                    <select
                      value={interviewDraft.interviewRecommendation}
                      onChange={(e) => {
                        setInterviewRecManual(true);
                        setInterviewDraft({
                          ...interviewDraft,
                          interviewRecommendation: e.target.value as InterviewRecommendation,
                        });
                      }}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    >
                      <option value="BELUM_INTERVIEW">Belum Interview</option>
                      <option value="DIREKOMENDASIKAN">Direkomendasikan</option>
                      <option value="CADANGAN">Cadangan</option>
                      <option value="TIDAK_DIREKOMENDASIKAN">Tidak Direkomendasikan</option>
                    </select>
                  </div>
                  <div className="sm:col-span-7">
                    <label className="block text-xs font-medium text-slate-700">
                      Catatan Evaluasi Pewawancara
                    </label>
                    <textarea
                      rows={3}
                      value={interviewDraft.interviewNotes}
                      onChange={(e) =>
                        setInterviewDraft({ ...interviewDraft, interviewNotes: e.target.value })
                      }
                      placeholder="Ringkasan hasil tanya jawab, kesiapan kerja shift, kejujuran, dan ekspektasi kandidat..."
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
                  <button
                    type="button"
                    disabled={isSyncing || !activeInterviewCandidate.interview?.conducted}
                    onClick={() => void handleResetInterview(activeInterviewCandidate)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Reset Belum Interview
                  </button>
                  <button
                    type="button"
                    disabled={isSyncing}
                    onClick={() => void handleSaveInterview(activeInterviewCandidate)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                  >
                    <ClipboardCheck className="h-4 w-4" />
                    Simpan Penilaian Interview
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 3: Live Spreadsheet Database Mirror */}
      {subTab === 'spreadsheet' && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Sheet Preview: <strong className="font-mono text-slate-900">{spreadsheetPreviewTab}</strong> · Strukturnya selaras dengan tab Google Sheets Anda
            </span>
            <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5">
              {(['Hasil_Kandidat', 'Penilaian_Interview'] as const).map((tabName) => (
                <button
                  key={tabName}
                  type="button"
                  onClick={() => setSpreadsheetPreviewTab(tabName)}
                  className={`rounded px-2.5 py-1 font-mono text-[11px] font-medium ${
                    spreadsheetPreviewTab === tabName
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tabName}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            {spreadsheetPreviewTab === 'Hasil_Kandidat' ? (
              <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    {[
                      'A: ID Ujian',
                      'B: Waktu Submit',
                      'C: Nama Lengkap',
                      'D: No. HP',
                      'E: Email',
                      'F: Durasi(s)',
                      'G: TabSwitch',
                      'H: PG',
                      'I: Skor PG',
                      'J: Isian',
                      'K: Essay',
                      'L: Excel',
                      'M: Skor Tes',
                      'N: Rekom. Tes',
                      'O: Skor Interview',
                      'P: Rekom. Interview',
                      'Q: Gabungan',
                      'R: Validasi',
                    ].map((col) => (
                      <th
                        key={col}
                        className="border-b border-r border-slate-200 px-3 py-2 text-left font-semibold whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredSubmissions.map((s) => (
                    <tr key={s.id} className="hover:bg-emerald-50/40">
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.id}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">
                        {new Date(s.submittedAt).toLocaleString('id-ID')}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.fullName}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.phone}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.email}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">{s.durationUsedSeconds}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">{s.tabSwitchCount}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.mcqCorrectCount}/{s.mcqTotalQuestions}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">{s.mcqScore}%</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">{s.shortAnswerScore}%</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">{s.essayScore}%</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">{s.excelScore}%</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right font-semibold">{s.totalWeightedScore}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.recommendation}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.interview?.conducted ? s.interview.interviewScore : '-'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">
                        {s.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right font-bold">
                        {s.finalCombinedScore ?? '-'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">
                        {s.validationStatus}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full border-collapse font-mono text-[11px] tabular-nums">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    {[
                      'A: ID Ujian',
                      'B: Nama Lengkap',
                      'C: Tgl Interview',
                      'D: Pewawancara',
                      'E: Komunikasi',
                      'F: Integritas',
                      'G: Keuangan',
                      'H: Ketahanan',
                      'I: Motivasi',
                      'J: Skor Interview',
                      'K: Rekomendasi',
                      'L: Gabungan Akhir',
                      'M: Catatan Interview',
                    ].map((col) => (
                      <th
                        key={col}
                        className="border-b border-r border-slate-200 px-3 py-2 text-left font-semibold whitespace-nowrap"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredSubmissions.map((s) => (
                    <tr key={s.id} className="hover:bg-emerald-50/40">
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.id}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">{s.fullName}</td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">
                        {s.interview?.interviewDate || '-'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">
                        {s.interview?.interviewerName || '-'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.interview?.criteria?.komunikasiEtika ?? 0}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.interview?.criteria?.kejujuranIntegritas ?? 0}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.interview?.criteria?.penguasaanKeuangan ?? 0}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.interview?.criteria?.ketahananTekanan ?? 0}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right">
                        {s.interview?.criteria?.motivasiLoyalitas ?? 0}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right font-semibold">
                        {s.interview?.conducted ? s.interview.interviewScore : 0}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 whitespace-nowrap">
                        {s.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2 text-right font-bold">
                        {s.finalCombinedScore ?? '-'}
                      </td>
                      <td className="border-b border-r border-slate-200 px-3 py-2">
                        {s.interview?.interviewNotes || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Sub-view 4: MCQ Answer Key Reference */}
      {subTab === 'bank_soal' && (
        <div className="space-y-3">
          {mcqBank.map((q) => (
            <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs text-slate-500">
                Soal {q.id} · {q.category}
              </div>
              <div className="mt-1 text-sm font-semibold text-slate-900">{q.question}</div>
              <div className="mt-2 text-xs text-emerald-800">
                Kunci: <strong>{String.fromCharCode(65 + q.correctIndex)}. {q.options[q.correctIndex]}</strong> — {q.explanation}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Candidate Detailed Evaluation Modal */}
      {selectedCandidate && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-2xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="font-mono text-xs text-slate-500">
                  {selectedCandidate.id} · {selectedCandidate.phone} · {selectedCandidate.email}
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  {selectedCandidate.fullName}
                </h2>
                <p className="text-xs text-slate-600">
                  Durasi {Math.floor(selectedCandidate.durationUsedSeconds / 60)}m{' '}
                  {selectedCandidate.durationUsedSeconds % 60}d · Perpindahan tab:{' '}
                  {selectedCandidate.tabSwitchCount}x
                  {selectedCandidate.autoSubmittedByTimeout ? ' · Auto-submit waktu habis' : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCandidate(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Tutup
              </button>
            </div>

            {/* Scores & Personality */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="rounded-lg border border-slate-200 p-4 lg:col-span-5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Rincian Skor Otomatis
                </h3>
                <div className="mt-3 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Pilihan Ganda (40%)</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedCandidate.mcqCorrectCount}/{selectedCandidate.mcqTotalQuestions} ({selectedCandidate.mcqScore}%)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Tes Excel 5 Study Case (25%)</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedCandidate.excelScore}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Essay Kepribadian (20%)</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedCandidate.essayScore}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Isian Situasional (15%)</span>
                    <span className="font-mono font-semibold text-slate-900">
                      {selectedCandidate.shortAnswerScore}%
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-emerald-700">
                    <span>Skor Akhir Terbobot</span>
                    <span className="font-mono">{selectedCandidate.totalWeightedScore} / 100</span>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 lg:col-span-7">
                <h3 className="text-sm font-semibold text-slate-900">
                  Profil Kepribadian: {selectedCandidate.personalitySummary.overallLabel}
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  {[
                    { label: 'Integritas', val: selectedCandidate.personalitySummary.integrity },
                    { label: 'Ketelitian', val: selectedCandidate.personalitySummary.accuracy },
                    {
                      label: 'Pelayanan',
                      val: selectedCandidate.personalitySummary.serviceOrientation,
                    },
                    {
                      label: 'Ketahanan Stres',
                      val: selectedCandidate.personalitySummary.stressResilience,
                    },
                  ].map((d) => (
                    <div key={d.label} className="rounded border border-slate-100 bg-slate-50 p-2.5">
                      <div className="flex justify-between">
                        <span className="text-slate-600">{d.label}</span>
                        <span className="font-mono font-bold text-slate-900">{d.val}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 5-Case Excel Audit */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Audit Tes Excel 5 Study Case ({selectedCandidate.excelScore}%)
              </h3>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {EXCEL_STUDY_CASES.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs"
                  >
                    <div className="text-[11px] text-slate-500">Study Case {sc.number}</div>
                    <div className="truncate font-semibold text-slate-800">{sc.title}</div>
                    <div className="mt-1 font-mono font-bold text-emerald-700">
                      {selectedCandidate.excelCaseScores?.[sc.id] ?? 0}%
                    </div>
                  </div>
                ))}
              </div>
              <InteractiveExcelWorkspace
                cellsByCase={selectedCandidate.excelCellsByCase ?? {}}
                readOnly
              />
            </div>

            {/* Short answers & Essays */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Jawaban Isian Singkat (3 Soal)
                </h3>
                {SHORT_ANSWER_PROMPTS.map((p) => (
                  <div key={p.id} className="border-t border-slate-100 pt-2.5 text-xs">
                    <div className="font-semibold text-slate-800">{p.title}</div>
                    <p className="mt-1 text-slate-600">
                      {selectedCandidate.shortAnswers[p.id] || '(Tidak diisi)'}
                    </p>
                  </div>
                ))}
              </div>

              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <h3 className="text-sm font-semibold text-slate-900">
                  Jawaban Essay Kepribadian (3 Soal)
                </h3>
                {ESSAY_PROMPTS.map((p) => (
                  <div key={p.id} className="border-t border-slate-100 pt-2.5 text-xs">
                    <div className="font-semibold text-slate-800">{p.title}</div>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-600">
                      {selectedCandidate.essayAnswers[p.id] || '(Tidak diisi)'}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Interview Summary Card inside Detail Modal */}
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    Hasil Penilaian Interview HR
                  </h3>
                  {selectedCandidate.interview?.conducted ? (
                    <p className="mt-1 text-xs text-slate-600">
                      Tanggal {selectedCandidate.interview.interviewDate || '-'} · Pewawancara:{' '}
                      {selectedCandidate.interview.interviewerName || '-'} ·{' '}
                      <span
                        className={`font-semibold ${interviewRecTextClass(
                          selectedCandidate.interview.interviewRecommendation
                        )}`}
                      >
                        {formatInterviewRecLabel(
                          selectedCandidate.interview.interviewRecommendation
                        )}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-500">
                      Kandidat ini belum dinilai pada tahap wawancara HR.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  {selectedCandidate.interview?.conducted && (
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-xs text-slate-500">
                        Interview {selectedCandidate.interview.interviewScore} / 100
                      </div>
                      <div className="text-sm font-bold text-emerald-700">
                        Skor Gabungan: {selectedCandidate.finalCombinedScore ?? '-'}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => openInterviewEditor(selectedCandidate, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5" />
                    {selectedCandidate.interview?.conducted
                      ? 'Edit Penilaian Interview'
                      : 'Mulai Penilaian Interview'}
                  </button>
                </div>
              </div>

              {selectedCandidate.interview?.conducted && (
                <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-5">
                  {INTERVIEW_CRITERIA_META.map((item) => (
                    <div key={item.key} className="rounded border border-slate-100 bg-slate-50 p-2">
                      <div className="truncate text-[11px] text-slate-500" title={item.label}>
                        {item.label}
                      </div>
                      <div className="mt-0.5 font-mono font-bold tabular-nums text-slate-900">
                        {selectedCandidate.interview.criteria[item.key]} / 5
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {selectedCandidate.interview?.interviewNotes && (
                <p className="mt-2 text-xs text-slate-600">
                  Catatan Interview: {selectedCandidate.interview.interviewNotes}
                </p>
              )}
            </div>

            {/* HR Validation Override */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Keputusan Validasi HR
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700">
                    Status Kelulusan
                  </label>
                  <select
                    value={overrideStatus}
                    onChange={(e) => setOverrideStatus(e.target.value as RecommendationStatus)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value="LULUS">LULUS</option>
                    <option value="DIPERTIMBANGKAN">DIPERTIMBANGKAN</option>
                    <option value="TIDAK_LULUS">TIDAK_LULUS</option>
                  </select>
                </div>
                <div className="sm:col-span-8">
                  <label className="block text-xs font-medium text-slate-700">
                    Catatan HR
                  </label>
                  <input
                    type="text"
                    value={overrideNotes}
                    onChange={(e) => setOverrideNotes(e.target.value)}
                    placeholder="Tambahkan catatan wawancara atau observasi..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={() => void handleSaveOverride()}
                  disabled={isSyncing}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  Simpan Validasi HR
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for all Workspace Mutations */}
      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        items={pendingConfirm?.items}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Konfirmasi'}
        isLoading={isSyncing}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => {
          const action = pendingConfirm;
          if (!action) return;
          void action
            .run()
            .then(() => setPendingConfirm(null))
            .catch((err: unknown) => {
              setPendingConfirm(null);
              setBannerMessage({
                type: 'error',
                text: err instanceof Error ? err.message : 'Operasi gagal dijalankan.',
              });
            });
        }}
      />
    </div>
  );
}
