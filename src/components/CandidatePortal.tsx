import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Send,
  UserCheck,
} from 'lucide-react';
import {
  ESSAY_PROMPTS,
  EXAM_DURATION_SECONDS,
  SHORT_ANSWER_PROMPTS,
} from '../lib/examPrompts.ts';
import { getClientMcqQuestions } from '../lib/examBank.ts';
import {
  computeCandidateLockId,
  isCandidateAlreadySubmittedInFirestore,
  isValidCandidateEmail,
  normalizeCandidatePhone,
  submitCandidateExamToFirestore,
} from '../lib/firestoreDb.ts';
import { EXCEL_STUDY_CASES } from '../lib/excelEngine.ts';
import type {
  CandidateReceipt,
  CandidateSession,
  McqQuestionClient,
} from '../types/recruitment.ts';
import { ConfirmActionModal } from './ConfirmActionModal.tsx';
import { InteractiveExcelWorkspace } from './InteractiveExcelWorkspace.tsx';

type ExamTab = 'pg' | 'isian' | 'essay' | 'excel';

interface CandidatePortalProps {
  onSubmissionComplete?: () => void;
}

function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, totalSeconds);
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CandidatePortal({ onSubmissionComplete }: CandidatePortalProps) {
  // Login state: Nama Lengkap, Nomor HP, Email Kandidat
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Active exam state
  const [session, setSession] = useState<CandidateSession | null>(null);
  const [questions, setQuestions] = useState<McqQuestionClient[]>([]);
  const [activeTab, setActiveTab] = useState<ExamTab>('pg');
  const [currentMcqIndex, setCurrentMcqIndex] = useState(0);
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, number>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({});
  const [excelCellsByCase, setExcelCellsByCase] = useState<
    Record<string, Record<string, string>>
  >({});
  const [remainingSeconds, setRemainingSeconds] = useState(EXAM_DURATION_SECONDS);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [showTabWarning, setShowTabWarning] = useState(false);

  // Submit & blind receipt state (NO scores shown to candidate)
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<CandidateReceipt | null>(null);

  const hasAutoSubmittedRef = useRef(false);

  const submitExam = useCallback(
    async (autoByTimeout: boolean) => {
      if (!session || isSubmitting) return;
      setIsSubmitting(true);
      setSubmitError(null);
      try {
        let receiptResult: CandidateReceipt | null = null;

        if (session.sessionToken === 'firestore-static') {
          receiptResult = await submitCandidateExamToFirestore({
            fullName: session.fullName,
            phone: session.phone,
            email: session.email,
            startedAt: session.startedAt,
            mcqAnswers,
            shortAnswers,
            essayAnswers,
            excelCellsByCase,
            autoSubmittedByTimeout: autoByTimeout,
            tabSwitchCount,
          });
        } else {
          const res = await fetch('/api/candidate/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              candidateKey: session.candidateKey,
              sessionToken: session.sessionToken,
              mcqAnswers,
              shortAnswers,
              essayAnswers,
              excelCellsByCase,
              autoSubmittedByTimeout: autoByTimeout,
              tabSwitchCount,
            }),
          });
          const isJson = res.headers.get('content-type')?.includes('application/json');
          if (!isJson) {
            receiptResult = await submitCandidateExamToFirestore({
              fullName: session.fullName,
              phone: session.phone,
              email: session.email,
              startedAt: session.startedAt,
              mcqAnswers,
              shortAnswers,
              essayAnswers,
              excelCellsByCase,
              autoSubmittedByTimeout: autoByTimeout,
              tabSwitchCount,
            });
          } else {
            const data = (await res.json()) as {
              receipt?: CandidateReceipt;
              error?: string;
            };
            if (!res.ok || !data.receipt) {
              throw new Error(data.error || 'Gagal mengirim jawaban ujian.');
            }
            receiptResult = data.receipt;
          }
        }

        setConfirmSubmitOpen(false);
        setReceipt(receiptResult);
        setSession(null);
        onSubmissionComplete?.();
      } catch (err: unknown) {
        setSubmitError(
          err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim ujian.'
        );
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      session,
      isSubmitting,
      mcqAnswers,
      shortAnswers,
      essayAnswers,
      excelCellsByCase,
      tabSwitchCount,
      onSubmissionComplete,
    ]
  );

  // Strict countdown timer tied to server expiresAt timestamp
  useEffect(() => {
    if (!session) return;
    hasAutoSubmittedRef.current = false;

    const tick = () => {
      const left = Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left === 0 && !hasAutoSubmittedRef.current) {
        hasAutoSubmittedRef.current = true;
        void submitExam(true);
      }
    };

    tick();
    const intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [session, submitExam]);

  // Tab switch detection during active exam
  useEffect(() => {
    if (!session) return;
    const handleVisibility = () => {
      if (document.hidden) {
        setTabSwitchCount((c) => c + 1);
        setShowTabWarning(true);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [session]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsLoggingIn(true);
    try {
      let nextSession: CandidateSession | null = null;
      let nextQuestions: McqQuestionClient[] | null = null;

      try {
        const res = await fetch('/api/candidate/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fullName, phone, email }),
        });
        const isJson = res.headers.get('content-type')?.includes('application/json');
        if (isJson) {
          const data = (await res.json()) as {
            session?: CandidateSession;
            questions?: McqQuestionClient[];
            error?: string;
          };
          if (!res.ok || !data.session || !data.questions) {
            throw new Error(data.error || 'Gagal memulai ujian.');
          }
          nextSession = data.session;
          nextQuestions = data.questions;
        }
      } catch (err) {
        if (err instanceof Error && !err.message.includes('Failed to fetch')) {
          throw err;
        }
      }

      // Fallback to Firebase Firestore mode on static hosting (e.g. GitHub Pages)
      if (!nextSession || !nextQuestions) {
        const cleanName = fullName.trim();
        const cleanPhone = normalizeCandidatePhone(phone);
        const cleanEmail = email.trim().toLowerCase();

        if (cleanName.length < 2 || cleanName.length > 80) {
          throw new Error('Nama lengkap wajib diisi (minimal 2 karakter).');
        }
        if (cleanPhone.length < 8 || cleanPhone.length > 18) {
          throw new Error('Nomor HP / WhatsApp wajib diisi dengan benar.');
        }
        if (!isValidCandidateEmail(cleanEmail)) {
          throw new Error('Alamat email kandidat tidak valid.');
        }

        const alreadySubmitted = await isCandidateAlreadySubmittedInFirestore(
          cleanEmail,
          cleanPhone
        );
        if (alreadySubmitted) {
          throw new Error(
            `Data kandidat (${cleanEmail} / ${cleanPhone}) sudah menyelesaikan ujian sebelumnya.`
          );
        }

        const lockId = await computeCandidateLockId(cleanEmail, cleanPhone);
        const storageKey = `rsu_session_${lockId}`;
        const now = Date.now();
        let restoredSession: CandidateSession | null = null;
        try {
          const savedRaw = window.localStorage.getItem(storageKey);
          if (savedRaw) {
            const parsed = JSON.parse(savedRaw) as CandidateSession;
            if (parsed.expiresAt > now) {
              restoredSession = { ...parsed, fullName: cleanName };
            }
          }
        } catch {
          restoredSession = null;
        }

        nextSession =
          restoredSession ?? {
            sessionToken: 'firestore-static',
            candidateKey: `${cleanEmail}|${cleanPhone}`,
            fullName: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            startedAt: now,
            expiresAt: now + EXAM_DURATION_SECONDS * 1000,
            durationSeconds: EXAM_DURATION_SECONDS,
          };
        window.localStorage.setItem(storageKey, JSON.stringify(nextSession));
        nextQuestions = getClientMcqQuestions();
      }

      setSession(nextSession);
      setQuestions(nextQuestions);
      setRemainingSeconds(
        Math.max(0, Math.ceil((nextSession.expiresAt - Date.now()) / 1000))
      );
      setActiveTab('pg');
      setCurrentMcqIndex(0);
    } catch (err: unknown) {
      setLoginError(err instanceof Error ? err.message : 'Gagal memulai ujian.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const answeredMcqCount = useMemo(() => Object.keys(mcqAnswers).length, [mcqAnswers]);
  const answeredShortCount = useMemo(
    () => SHORT_ANSWER_PROMPTS.filter((p) => (shortAnswers[p.id] ?? '').trim().length > 0).length,
    [shortAnswers]
  );
  const answeredEssayCount = useMemo(
    () => ESSAY_PROMPTS.filter((p) => (essayAnswers[p.id] ?? '').trim().length > 0).length,
    [essayAnswers]
  );

  const totalExcelTargetCells = useMemo(
    () => EXCEL_STUDY_CASES.reduce((acc, sc) => acc + sc.tasks.length, 0),
    []
  );
  const filledExcelCount = useMemo(
    () =>
      EXCEL_STUDY_CASES.reduce((acc, sc) => {
        const map = excelCellsByCase[sc.id] ?? {};
        return acc + sc.tasks.filter((t) => (map[t.cell] ?? '').trim().length > 0).length;
      }, 0),
    [excelCellsByCase]
  );

  // 1. Simple submission confirmation screen ONLY (no scores revealed)
  if (receipt) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <img
            src="./assets/aistudio/LOGO_RSUTK_HD_807e4ad8.png"
            alt="Logo RSU Trimedika Ketapang"
            className="mx-auto mb-4 h-16 w-auto object-contain"
          />
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Ujian Anda Telah Berhasil Dikirim
          </h1>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
            Terima kasih telah mengikuti seleksi{' '}
            <strong className="text-slate-800">
              Rekrutmen Staff Keuangan / Kasir RSU Trimedika Ketapang
            </strong>
            . Seluruh jawaban Anda telah tercatat ke dalam sistem untuk proses evaluasi oleh Tim HR.
          </p>

          <div className="mx-auto mt-6 max-w-md rounded-lg border border-slate-200 bg-slate-50 p-4 text-left text-xs">
            <div className="flex justify-between py-1.5 border-b border-slate-200/70">
              <span className="text-slate-500">Nomor Referensi</span>
              <span className="font-mono font-semibold text-slate-900">{receipt.id}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200/70">
              <span className="text-slate-500">Nama Kandidat</span>
              <span className="font-semibold text-slate-900">{receipt.fullName}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200/70">
              <span className="text-slate-500">Nomor HP</span>
              <span className="font-mono text-slate-800">{receipt.phone}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-200/70">
              <span className="text-slate-500">Email</span>
              <span className="text-slate-800">{receipt.email}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-slate-500">Waktu Submit</span>
              <span className="font-mono text-slate-800">
                {new Date(receipt.submittedAt).toLocaleString('id-ID')}
              </span>
            </div>
          </div>

          <p className="mt-5 text-xs text-slate-500">
            Kandidat yang lolos ke tahap wawancara akan dihubungi langsung oleh Tim HR RSU Trimedika Ketapang melalui nomor HP atau email terdaftar.
          </p>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setFullName('');
                setPhone('');
                setEmail('');
                setMcqAnswers({});
                setShortAnswers({});
                setEssayAnswers({});
                setExcelCellsByCase({});
                setTabSwitchCount(0);
              }}
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Initial screen: directly fill Nama, Nomor HP, Email
  if (!session) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
          {/* Left column: Concise Overview */}
          <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
            <div className="flex items-center gap-4">
              <img
                src="./assets/aistudio/LOGO_RSUTK_HD_807e4ad8.png"
                alt="Logo RSU Trimedika Ketapang"
                className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Rekrutmen Staff Keuangan / Kasir RSU Trimedika Ketapang
                </h1>
                <p className="mt-1.5 text-sm text-slate-600">
                  Waktu pengerjaan 45 menit.
                </p>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                <span className="text-sm font-semibold text-slate-900">
                  01. Pilihan Ganda
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  40 Soal
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                <span className="text-sm font-semibold text-slate-900">
                  02. Isian Singkat
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  3 Kasus
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                <span className="text-sm font-semibold text-slate-900">
                  03. Essay Kepribadian
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  3 Essay
                </span>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-3.5">
                <span className="text-sm font-semibold text-slate-900">
                  04. Tes Praktik Excel
                </span>
                <span className="font-mono text-xs font-semibold text-emerald-700">
                  5 Study Case
                </span>
              </div>
            </div>
          </div>

          {/* Right column: Direct Name, Phone, Email Form */}
          <div className="flex flex-col justify-center rounded-xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">Data Kandidat</h2>
                <p className="text-xs text-slate-500">
                  Isi nama lengkap, nomor HP, dan email aktif untuk memulai
                </p>
              </div>
            </div>

            <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="candidate-fullname"
                  className="block text-xs font-medium text-slate-700"
                >
                  Nama Lengkap (Sesuai KTP)
                </label>
                <input
                  id="candidate-fullname"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="contoh: Rina Kusuma Putri"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="candidate-phone"
                  className="block text-xs font-medium text-slate-700"
                >
                  Nomor HP / WhatsApp Aktif
                </label>
                <input
                  id="candidate-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="contoh: 081234567890"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              <div>
                <label
                  htmlFor="candidate-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Email Kandidat
                </label>
                <input
                  id="candidate-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                />
              </div>

              {loginError && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
              >
                {isLoggingIn ? 'Menyiapkan Soal...' : 'Mulai Ujian Sekarang (45 Menit)'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // 3. Active timed exam view
  const currentQuestion = questions[currentMcqIndex];
  const timerState =
    remainingSeconds <= 120
      ? 'critical'
      : remainingSeconds <= 600
        ? 'warning'
        : 'normal';

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      {/* Exam Status & Strict Timer Bar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs text-slate-500">
              Kandidat: <span className="font-semibold text-slate-900">{session.fullName}</span> ·{' '}
              <span className="font-mono">{session.phone}</span> · {session.email}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span>PG: {answeredMcqCount}/{questions.length}</span>
              <span aria-hidden="true">·</span>
              <span>Isian: {answeredShortCount}/{SHORT_ANSWER_PROMPTS.length}</span>
              <span aria-hidden="true">·</span>
              <span>Essay: {answeredEssayCount}/{ESSAY_PROMPTS.length}</span>
              <span aria-hidden="true">·</span>
              <span>Excel (5 Kasus): {filledExcelCount}/{totalExcelTargetCells} sel</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2.5 rounded-lg border px-3.5 py-2 ${
                timerState === 'critical'
                  ? 'border-red-300 bg-red-50 text-red-700'
                  : timerState === 'warning'
                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
              }`}
            >
              <Clock className="h-4 w-4 shrink-0" />
              <div>
                <div className="font-mono text-lg font-bold leading-none tabular-nums">
                  {formatCountdown(remainingSeconds)}
                </div>
                <div className="mt-0.5 text-[10px] font-medium">
                  {timerState === 'critical'
                    ? 'Segera Selesai'
                    : timerState === 'warning'
                      ? 'Sisa Waktu Terbatas'
                      : 'Waktu Tersisa'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setConfirmSubmitOpen(true)}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              Selesai & Kirim
            </button>
          </div>
        </div>

        {showTabWarning && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <span>
              Perhatian: Sistem mencatat perpindahan tab/jendela browser ({tabSwitchCount}x). Harap tetap fokus pada halaman ujian hingga selesai.
            </span>
            <button
              type="button"
              onClick={() => setShowTabWarning(false)}
              className="font-medium underline whitespace-nowrap"
            >
              Tutup
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {[
            { id: 'pg' as const, label: `1. Pilihan Ganda (${answeredMcqCount}/${questions.length})` },
            {
              id: 'isian' as const,
              label: `2. Isian (${answeredShortCount}/${SHORT_ANSWER_PROMPTS.length})`,
            },
            {
              id: 'essay' as const,
              label: `3. Essay (${answeredEssayCount}/${ESSAY_PROMPTS.length})`,
            },
            {
              id: 'excel' as const,
              label: `4. Tes Excel 5 Study Case (${filledExcelCount}/${totalExcelTargetCells})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {submitError && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {submitError}
        </div>
      )}

      {/* Tab Content */}
      <div className="mt-5">
        {activeTab === 'pg' && currentQuestion && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
            <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  {currentQuestion.category} · Soal {currentMcqIndex + 1} dari {questions.length}
                </span>
                <span className="font-mono">
                  {mcqAnswers[currentQuestion.id] !== undefined ? 'Terjawab' : 'Belum dijawab'}
                </span>
              </div>

              <h2 className="mt-3 text-base font-semibold leading-relaxed text-slate-900 sm:text-lg">
                {currentQuestion.id}. {currentQuestion.question}
              </h2>

              <div className="mt-5 space-y-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const selected = mcqAnswers[currentQuestion.id] === idx;
                  const letter = String.fromCharCode(65 + idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setMcqAnswers((prev) => ({ ...prev, [currentQuestion.id]: idx }))
                      }
                      className={`flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                        selected
                          ? 'border-emerald-600 bg-emerald-50/70 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-xs font-semibold ${
                          selected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="leading-relaxed">{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setCurrentMcqIndex((i) => Math.max(0, i - 1))}
                  disabled={currentMcqIndex === 0}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Sebelumnya
                </button>

                {currentMcqIndex < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setCurrentMcqIndex((i) => Math.min(questions.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Soal Berikutnya
                    <ChevronRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('isian')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                  >
                    Lanjut ke Bagian Isian
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Dynamic MCQ Navigation Matrix */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Navigasi {questions.length} Soal Pilihan Ganda
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Klik nomor soal untuk melompat langsung
              </p>
              <div className="mt-4 grid grid-cols-5 sm:grid-cols-8 gap-2">
                {questions.map((q, idx) => {
                  const isAnswered = mcqAnswers[q.id] !== undefined;
                  const isCurrent = idx === currentMcqIndex;
                  return (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentMcqIndex(idx)}
                      className={`h-9 rounded-md font-mono text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'ring-2 ring-slate-900 bg-slate-900 text-white'
                          : isAnswered
                            ? 'border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {q.id}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'isian' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">
                Bagian 2: Isian Singkat & Situasi Lapangan (3 Soal)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Jawab setiap skenario secara jujur, lugas, dan sesuai prosedur kerja Staff Keuangan / Kasir RSU Trimedika Ketapang.
              </p>
            </div>

            {SHORT_ANSWER_PROMPTS.map((item, idx) => {
              const val = shortAnswers[item.id] ?? '';
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span>
                      Isian {idx + 1} dari {SHORT_ANSWER_PROMPTS.length} · Aspek {item.trait}
                    </span>
                    <span className="font-mono">
                      {val.trim().split(/\s+/).filter(Boolean).length} kata
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {item.scenario}
                  </p>
                  <textarea
                    rows={3}
                    value={val}
                    onChange={(e) =>
                      setShortAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder={item.placeholder}
                    className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
              );
            })}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTab('essay')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Lanjut ke Bagian Essay
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'essay' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="text-base font-semibold text-slate-900">
                Bagian 3: Essay Evaluasi Kepribadian & Integritas (3 Soal)
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Jelaskan prinsip kerja dan pengambilan keputusan Anda secara mendalam (disarankan minimal 35 kata per essay).
              </p>
            </div>

            {ESSAY_PROMPTS.map((item, idx) => {
              const val = essayAnswers[item.id] ?? '';
              const words = val.trim().split(/\s+/).filter(Boolean).length;
              const meetsMin = words >= item.minWords;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="text-slate-500">
                      Essay {idx + 1} dari {ESSAY_PROMPTS.length} · Fokus {item.trait}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono font-medium ${
                        meetsMin ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {meetsMin && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {words}/{item.minWords} kata minimal
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">
                    {item.prompt}
                  </p>
                  <textarea
                    rows={5}
                    value={val}
                    onChange={(e) =>
                      setEssayAnswers((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="Tuliskan jawaban essay Anda secara jelas dan terstruktur..."
                    className="mt-3 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
                  />
                </div>
              );
            })}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setActiveTab('excel')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Lanjut ke Tes Excel (5 Study Case)
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'excel' && (
          <div className="space-y-4">
            <InteractiveExcelWorkspace
              cellsByCase={excelCellsByCase}
              onChange={setExcelCellsByCase}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Send className="h-4 w-4" />
                Selesai & Kirim Semua Ujian
              </button>
            </div>
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={confirmSubmitOpen}
        title="Kirim Seluruh Jawaban Ujian?"
        description="Pastikan seluruh bagian sudah Anda kerjakan. Setelah dikirim, jawaban tidak dapat diubah lagi."
        items={[
          `Pilihan Ganda terjawab: ${answeredMcqCount} dari ${questions.length} soal`,
          `Isian Singkat terisi: ${answeredShortCount} dari ${SHORT_ANSWER_PROMPTS.length} soal`,
          `Essay Kepribadian terisi: ${answeredEssayCount} dari ${ESSAY_PROMPTS.length} soal`,
          `Tes Excel (5 Study Case) terisi: ${filledExcelCount} dari ${totalExcelTargetCells} sel`,
        ]}
        confirmLabel="Ya, Kirim Jawaban"
        isLoading={isSubmitting}
        onConfirm={() => void submitExam(false)}
        onCancel={() => setConfirmSubmitOpen(false)}
      />
    </div>
  );
}
