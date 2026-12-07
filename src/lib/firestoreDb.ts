import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  MCQ_BANK,
  evaluateFullCandidateExam,
} from './examBank.ts';
import {
  OperationType,
  db,
  handleFirestoreError,
} from './googleWorkspace.ts';
import type {
  CandidateReceipt,
  CandidateSubmission,
  InterviewAssessment,
  InterviewCriteria,
  InterviewRecommendation,
  McqQuestionServer,
  RecommendationStatus,
  ValidationStatus,
  WorkspaceConfig,
} from '../types/recruitment.ts';

const EXPECTED_STATIC_ADMIN_DIGEST =
  '13231f13ad4f4872931bdb6c6585e9f8609e2b464f931b76530e67fe9f43d9c3';

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function verifyStaticAdminCredentials(
  username: string,
  password: string
): Promise<boolean> {
  const digest = await sha256Hex(`rsu-trimedika:${username.trim()}:${password}`);
  return digest === EXPECTED_STATIC_ADMIN_DIGEST;
}

export function normalizeCandidatePhone(raw: string): string {
  return raw.replace(/[\s\-().]/g, '');
}

export function isValidCandidateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function computeCandidateLockId(
  email: string,
  phone: string
): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}|${normalizeCandidatePhone(phone)}`;
  const hash = await sha256Hex(normalized);
  return `lock_${hash.slice(0, 48)}`;
}

export async function isCandidateAlreadySubmittedInFirestore(
  email: string,
  phone: string
): Promise<boolean> {
  const lockId = await computeCandidateLockId(email, phone);
  if (typeof window !== 'undefined' && window.localStorage.getItem(`rsu_${lockId}`) === '1') {
    return true;
  }
  if (!db) return false;
  try {
    const snap = await getDoc(doc(db, 'candidate_locks', lockId));
    return snap.exists();
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `candidate_locks/${lockId}`);
  }
}

export async function submitCandidateExamToFirestore(params: {
  fullName: string;
  phone: string;
  email: string;
  startedAt: number;
  mcqAnswers: Record<number, number>;
  shortAnswers: Record<string, string>;
  essayAnswers: Record<string, string>;
  excelCellsByCase: Record<string, Record<string, string>>;
  autoSubmittedByTimeout: boolean;
  tabSwitchCount: number;
}): Promise<CandidateReceipt> {
  if (!db) {
    throw new Error('Koneksi Firebase Firestore belum siap.');
  }

  const normalizedPhone = normalizeCandidatePhone(params.phone);
  const normalizedEmail = params.email.trim().toLowerCase();
  const candidateKey = `${normalizedEmail}|${normalizedPhone}`;
  const lockId = await computeCandidateLockId(normalizedEmail, normalizedPhone);

  const already = await isCandidateAlreadySubmittedInFirestore(
    normalizedEmail,
    normalizedPhone
  );
  if (already) {
    throw new Error(
      `Data kandidat (${normalizedEmail} / ${normalizedPhone}) sudah menyelesaikan ujian sebelumnya.`
    );
  }

  const submittedAtMs = Date.now();
  const submittedAt = new Date(submittedAtMs).toISOString();
  const durationUsedSeconds = Math.max(
    1,
    Math.min(2700, Math.round((submittedAtMs - params.startedAt) / 1000))
  );

  const evaluation = evaluateFullCandidateExam({
    mcqAnswers: params.mcqAnswers,
    shortAnswers: params.shortAnswers,
    essayAnswers: params.essayAnswers,
    excelCellsByCase: params.excelCellsByCase,
    tabSwitchCount: params.tabSwitchCount,
  });

  const submissionId = `RSU-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;

  const stringKeyedMcqAnswers: Record<string, number> = {};
  for (const [k, v] of Object.entries(params.mcqAnswers)) {
    if (typeof v === 'number') {
      stringKeyedMcqAnswers[String(k)] = v;
    }
  }

  const submissionPayload = {
    id: submissionId,
    candidateKey: candidateKey.slice(0, 160),
    fullName: params.fullName.trim().slice(0, 100),
    phone: normalizedPhone.slice(0, 24),
    email: normalizedEmail.slice(0, 120),
    startedAt: new Date(params.startedAt).toISOString(),
    submittedAt,
    durationUsedSeconds,
    autoSubmittedByTimeout: Boolean(params.autoSubmittedByTimeout),
    tabSwitchCount: Number(params.tabSwitchCount) || 0,
    mcqAnswers: stringKeyedMcqAnswers,
    mcqCorrectCount: evaluation.mcqCorrectCount,
    mcqTotalQuestions: evaluation.mcqTotalQuestions,
    mcqScore: evaluation.mcqScore,
    shortAnswers: {
      isian_1: (params.shortAnswers['isian_1'] ?? '').slice(0, 2000),
      isian_2: (params.shortAnswers['isian_2'] ?? '').slice(0, 2000),
      isian_3: (params.shortAnswers['isian_3'] ?? '').slice(0, 2000),
    },
    shortAnswerScore: evaluation.shortAnswerScore,
    essayAnswers: {
      essay_1: (params.essayAnswers['essay_1'] ?? '').slice(0, 4000),
      essay_2: (params.essayAnswers['essay_2'] ?? '').slice(0, 4000),
      essay_3: (params.essayAnswers['essay_3'] ?? '').slice(0, 4000),
    },
    essayScore: evaluation.essayScore,
    personalitySummary: evaluation.personalitySummary,
    excelCellsByCase: params.excelCellsByCase,
    excelEvaluations: evaluation.excelEvaluations,
    excelCaseScores: evaluation.excelCaseScores,
    excelScore: evaluation.excelScore,
    totalWeightedScore: evaluation.totalWeightedScore,
    validationStatus: evaluation.validationStatus,
    recommendation: evaluation.recommendation,
    validatedAt: submittedAt,
    validatedBy: 'Validasi Otomatis Sistem',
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
      interviewScore: 0,
      interviewRecommendation: 'BELUM_INTERVIEW' as InterviewRecommendation,
      interviewNotes: '',
      updatedAt: null,
    },
    finalCombinedScore: null,
    sheetSynced: false,
    sheetSyncedAt: null,
    adminNotes: '',
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'submissions', submissionId), submissionPayload);
    batch.set(doc(db, 'candidate_locks', lockId), {
      status: 'SUBMITTED',
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    if (typeof window !== 'undefined') {
      window.localStorage.setItem(`rsu_${lockId}`, '1');
      window.localStorage.removeItem(`rsu_session_${lockId}`);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `submissions/${submissionId}`);
  }

  return {
    id: submissionId,
    fullName: submissionPayload.fullName,
    phone: submissionPayload.phone,
    email: submissionPayload.email,
    submittedAt,
    autoSubmittedByTimeout: submissionPayload.autoSubmittedByTimeout,
  };
}

export async function fetchAdminDashboardFromFirestore(): Promise<{
  submissions: CandidateSubmission[];
  workspaceConfig: WorkspaceConfig;
  mcqBank: McqQuestionServer[];
}> {
  if (!db) {
    throw new Error('Koneksi Firebase Firestore belum siap.');
  }

  let submissions: CandidateSubmission[] = [];
  try {
    const q = query(
      collection(db, 'submissions'),
      orderBy('createdAt', 'desc'),
      limit(200)
    );
    const snap = await getDocs(q);
    submissions = snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const { createdAt: _c, updatedAt: _u, ...rest } = raw;
      void _c;
      void _u;
      return rest as unknown as CandidateSubmission;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'submissions');
  }

  let workspaceConfig: WorkspaceConfig = {
    spreadsheetId: null,
    spreadsheetUrl: null,
    spreadsheetTitle: null,
    lastSyncedAt: null,
  };
  try {
    const cfgSnap = await getDoc(doc(db, 'workspace_config', 'default'));
    if (cfgSnap.exists()) {
      const cfg = cfgSnap.data() as Record<string, unknown>;
      workspaceConfig = {
        spreadsheetId: (cfg.spreadsheetId as string | null) ?? null,
        spreadsheetUrl: (cfg.spreadsheetUrl as string | null) ?? null,
        spreadsheetTitle: (cfg.spreadsheetTitle as string | null) ?? null,
        lastSyncedAt: (cfg.lastSyncedAt as string | null) ?? null,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'workspace_config/default');
  }

  return {
    submissions,
    workspaceConfig,
    mcqBank: MCQ_BANK,
  };
}

export async function saveInterviewInFirestore(
  submission: CandidateSubmission,
  payload: {
    conducted: boolean;
    interviewDate: string;
    interviewerName: string;
    criteria: InterviewCriteria;
    interviewRecommendation: InterviewRecommendation;
    interviewNotes: string;
  }
): Promise<CandidateSubmission> {
  if (!db) {
    throw new Error('Koneksi Firebase Firestore belum siap.');
  }

  const values = [
    payload.criteria.komunikasiEtika,
    payload.criteria.kejujuranIntegritas,
    payload.criteria.penguasaanKeuangan,
    payload.criteria.ketahananTekanan,
    payload.criteria.motivasiLoyalitas,
  ];
  const avgScale = values.reduce((a, b) => a + b, 0) / 5;
  const interviewScore = payload.conducted ? Math.round((avgScale / 5) * 100) : 0;

  let interviewRecommendation = payload.interviewRecommendation;
  if (payload.conducted && interviewRecommendation === 'BELUM_INTERVIEW') {
    interviewRecommendation =
      interviewScore >= 75
        ? 'DIREKOMENDASIKAN'
        : interviewScore >= 60
          ? 'CADANGAN'
          : 'TIDAK_DIREKOMENDASIKAN';
  }
  if (!payload.conducted) {
    interviewRecommendation = 'BELUM_INTERVIEW';
  }

  const updatedAtIso = new Date().toISOString();
  const interview: InterviewAssessment = {
    conducted: payload.conducted,
    interviewDate: payload.interviewDate.slice(0, 32),
    interviewerName: payload.interviewerName.slice(0, 120),
    criteria: payload.criteria,
    interviewScore,
    interviewRecommendation,
    interviewNotes: payload.interviewNotes.slice(0, 2000),
    updatedAt: updatedAtIso,
  };

  const finalCombinedScore = payload.conducted
    ? Math.round(submission.totalWeightedScore * 0.6 + interviewScore * 0.4)
    : null;

  try {
    await updateDoc(doc(db, 'submissions', submission.id), {
      interview,
      finalCombinedScore,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `submissions/${submission.id}`);
  }

  return {
    ...submission,
    interview,
    finalCombinedScore,
  };
}

export async function updateValidationInFirestore(
  submission: CandidateSubmission,
  payload: {
    validationStatus: ValidationStatus;
    recommendation: RecommendationStatus;
    validatedBy: string;
    adminNotes: string;
  }
): Promise<CandidateSubmission> {
  if (!db) {
    throw new Error('Koneksi Firebase Firestore belum siap.');
  }

  const validatedAt = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'submissions', submission.id), {
      validationStatus: payload.validationStatus,
      recommendation: payload.recommendation,
      validatedAt,
      validatedBy: payload.validatedBy.slice(0, 120),
      adminNotes: payload.adminNotes.slice(0, 2000),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `submissions/${submission.id}`);
  }

  return {
    ...submission,
    validationStatus: payload.validationStatus,
    recommendation: payload.recommendation,
    validatedAt,
    validatedBy: payload.validatedBy,
    adminNotes: payload.adminNotes,
  };
}

export async function saveWorkspaceConfigInFirestore(
  config: WorkspaceConfig
): Promise<WorkspaceConfig> {
  if (!db) {
    throw new Error('Koneksi Firebase Firestore belum siap.');
  }

  try {
    await setDoc(doc(db, 'workspace_config', 'default'), {
      spreadsheetId: config.spreadsheetId ?? null,
      spreadsheetUrl: config.spreadsheetUrl ?? null,
      spreadsheetTitle: config.spreadsheetTitle ?? null,
      lastSyncedAt: config.lastSyncedAt ?? null,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'workspace_config/default');
  }

  return config;
}

export async function markSubmissionsSyncedInFirestore(
  ids: string[],
  syncedAt: string
): Promise<void> {
  if (!db || ids.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of ids) {
      batch.update(doc(db, 'submissions', id), {
        sheetSynced: true,
        sheetSyncedAt: syncedAt,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, 'submissions');
  }
}

export async function deleteSubmissionFromFirestore(
  submission: CandidateSubmission
): Promise<void> {
  if (!db) {
    throw new Error('Koneksi Firebase Firestore belum siap.');
  }

  const lockId = await computeCandidateLockId(submission.email, submission.phone);
  try {
    await deleteDoc(doc(db, 'submissions', submission.id));
    await deleteDoc(doc(db, 'candidate_locks', lockId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `submissions/${submission.id}`);
  }
}

export async function clearAllSubmissionsFromFirestore(
  submissions: CandidateSubmission[]
): Promise<void> {
  if (!db || submissions.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const sub of submissions) {
      const lockId = await computeCandidateLockId(sub.email, sub.phone);
      batch.delete(doc(db, 'submissions', sub.id));
      batch.delete(doc(db, 'candidate_locks', lockId));
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'submissions');
  }
}

export function buildSubmissionsCsv(submissions: CandidateSubmission[]): string {
  const csvEscape = (v: unknown): string => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers = [
    'ID Ujian',
    'Waktu Submit',
    'Nama Lengkap',
    'No. HP',
    'Email',
    'Durasi (Detik)',
    'Pindah Tab',
    'Benar PG',
    'Total Soal PG',
    'Skor PG (%)',
    'Skor Isian (%)',
    'Skor Essay (%)',
    'Skor Excel (%)',
    'Kasus 1',
    'Kasus 2',
    'Kasus 3',
    'Kasus 4',
    'Kasus 5',
    'Skor Tes Akhir',
    'Rekomendasi Tes',
    'Skor Interview',
    'Rekomendasi Interview',
    'Skor Gabungan Akhir',
    'Status Validasi',
    'Sheets Synced',
    'Ringkasan Kepribadian',
  ];

  const rows = submissions.map((s) =>
    [
      s.id,
      new Date(s.submittedAt).toLocaleString('id-ID'),
      s.fullName,
      s.phone,
      s.email,
      s.durationUsedSeconds,
      s.tabSwitchCount,
      s.mcqCorrectCount,
      s.mcqTotalQuestions,
      s.mcqScore,
      s.shortAnswerScore,
      s.essayScore,
      s.excelScore,
      s.excelCaseScores?.case_1 ?? 0,
      s.excelCaseScores?.case_2 ?? 0,
      s.excelCaseScores?.case_3 ?? 0,
      s.excelCaseScores?.case_4 ?? 0,
      s.excelCaseScores?.case_5 ?? 0,
      s.totalWeightedScore,
      s.recommendation,
      s.interview?.conducted ? s.interview.interviewScore : '-',
      s.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW',
      s.finalCombinedScore ?? '-',
      s.validationStatus,
      s.sheetSynced ? 'SUDAH' : 'BELUM',
      s.personalitySummary.notes,
    ]
      .map(csvEscape)
      .join(',')
  );

  return '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n');
}
