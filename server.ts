import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ESSAY_PROMPTS, EXAM_DURATION_SECONDS, SHORT_ANSWER_PROMPTS } from './src/data/examPrompts.ts';
import {
  MCQ_BANK,
  evaluateFullCandidateExam,
  getClientMcqQuestions,
} from './server/examBank.ts';
import { readDatabase, writeDatabase } from './server/store.ts';
import type {
  CandidateReceipt,
  CandidateSession,
  CandidateSubmission,
  InterviewAssessment,
  InterviewRecommendation,
  RecommendationStatus,
  ValidationStatus,
} from './src/types/recruitment.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

interface LoginRateBucket {
  count: number;
  resetAtMs: number;
}
const loginAttemptsByIp = new Map<string, LoginRateBucket>();

function isLoginRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = loginAttemptsByIp.get(ip);
  if (!bucket || bucket.resetAtMs <= now) {
    loginAttemptsByIp.set(ip, { count: 1, resetAtMs: now + 5 * 60 * 1000 });
    return false;
  }
  bucket.count += 1;
  return bucket.count > 20;
}

function timingSafeEqualString(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function issueAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: username, exp: Date.now() + ADMIN_SESSION_TTL_MS }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeEqualString(sigB64, expectedSig)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      u?: string;
      exp?: number;
    };
    if (!parsed.u || !parsed.exp || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed.u;
  } catch {
    return null;
  }
}

interface AuthenticatedRequest extends express.Request {
  adminUsername?: string;
}

function requireAdminAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Silakan masuk menggunakan username dan password Admin HR.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  const verifiedUsername = verifyAdminToken(token);
  if (!verifiedUsername) {
    res.status(401).json({
      error: 'Sesi Admin HR tidak valid atau sudah berakhir. Silakan masuk ulang.',
    });
    return;
  }

  req.adminUsername = verifiedUsername;
  next();
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function normalizePhone(raw: string): string {
  return raw.trim().replace(/[^\d+]/g, '');
}

function createDefaultInterview(): InterviewAssessment {
  return {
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
    interviewRecommendation: 'BELUM_INTERVIEW',
    interviewNotes: '',
    updatedAt: null,
  };
}

function clampRating(val: unknown): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(5, Math.round(n)));
}

function csvEscape(value: string | number | boolean | null | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '3mb' }));

  // Candidate: login directly with fullName, phone, and email
  app.post('/api/candidate/login', (req, res) => {
    const body = req.body as {
      fullName?: string;
      phone?: string;
      email?: string;
    };

    const fullName = String(body.fullName ?? '').trim();
    const phone = normalizePhone(String(body.phone ?? ''));
    const email = String(body.email ?? '').trim().toLowerCase();

    if (fullName.length < 2 || fullName.length > 80) {
      res.status(400).json({ error: 'Nama lengkap wajib diisi (minimal 2 karakter).' });
      return;
    }
    if (phone.length < 8 || phone.length > 18) {
      res.status(400).json({ error: 'Nomor HP / WhatsApp wajib diisi dengan benar.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Alamat email kandidat tidak valid.' });
      return;
    }

    const candidateKey = `${email}|${phone}`;
    const db = readDatabase();

    const alreadySubmitted = db.submissions.find(
      (s) => s.email.toLowerCase() === email || s.phone === phone
    );
    if (alreadySubmitted) {
      res.status(409).json({
        error: `Data kandidat (${alreadySubmitted.email} / ${alreadySubmitted.phone}) sudah menyelesaikan ujian pada ${new Date(
          alreadySubmitted.submittedAt
        ).toLocaleString('id-ID')}.`,
      });
      return;
    }

    const existingSession = db.activeSessions[candidateKey];
    const now = Date.now();

    if (existingSession && existingSession.expiresAt > now) {
      const updatedSession: CandidateSession = {
        ...existingSession,
        fullName,
      };
      db.activeSessions[candidateKey] = updatedSession;
      writeDatabase(db);
      res.json({
        session: updatedSession,
        questions: getClientMcqQuestions(),
      });
      return;
    }

    const session: CandidateSession = {
      sessionToken: crypto.randomBytes(24).toString('hex'),
      candidateKey,
      fullName,
      phone,
      email,
      startedAt: now,
      expiresAt: now + EXAM_DURATION_SECONDS * 1000,
      durationSeconds: EXAM_DURATION_SECONDS,
    };

    db.activeSessions[candidateKey] = session;
    writeDatabase(db);

    res.json({
      session,
      questions: getClientMcqQuestions(),
    });
  });

  // Candidate: submit exam -> server evaluates silently and returns submission confirmation receipt ONLY (no scores)
  app.post('/api/candidate/submit', (req, res) => {
    const body = req.body as {
      candidateKey?: string;
      sessionToken?: string;
      mcqAnswers?: Record<string | number, number>;
      shortAnswers?: Record<string, string>;
      essayAnswers?: Record<string, string>;
      excelCellsByCase?: Record<string, Record<string, string>>;
      autoSubmittedByTimeout?: boolean;
      tabSwitchCount?: number;
    };

    const candidateKey = String(body.candidateKey ?? '').trim();
    const sessionToken = String(body.sessionToken ?? '').trim();

    if (!candidateKey || !sessionToken) {
      res.status(400).json({ error: 'Sesi kandidat tidak ditemukan.' });
      return;
    }

    const db = readDatabase();
    const session = db.activeSessions[candidateKey];
    if (!session || session.sessionToken !== sessionToken) {
      res.status(401).json({ error: 'Token sesi ujian tidak valid atau sudah selesai.' });
      return;
    }

    const now = Date.now();
    const elapsedSec = Math.max(
      1,
      Math.min(EXAM_DURATION_SECONDS, Math.round((now - session.startedAt) / 1000))
    );
    const timedOut = Boolean(body.autoSubmittedByTimeout) || now > session.expiresAt;

    const normalizedMcq: Record<number, number> = {};
    if (body.mcqAnswers && typeof body.mcqAnswers === 'object') {
      for (const [k, v] of Object.entries(body.mcqAnswers)) {
        const qId = Number(k);
        if (Number.isInteger(qId) && typeof v === 'number' && Number.isInteger(v)) {
          normalizedMcq[qId] = v;
        }
      }
    }

    const normalizedShort: Record<string, string> = {};
    for (const p of SHORT_ANSWER_PROMPTS) {
      normalizedShort[p.id] = String(body.shortAnswers?.[p.id] ?? '').slice(0, 1500);
    }

    const normalizedEssay: Record<string, string> = {};
    for (const p of ESSAY_PROMPTS) {
      normalizedEssay[p.id] = String(body.essayAnswers?.[p.id] ?? '').slice(0, 4000);
    }

    const normalizedExcelByCase: Record<string, Record<string, string>> = {};
    if (body.excelCellsByCase && typeof body.excelCellsByCase === 'object') {
      for (const [caseId, cellMap] of Object.entries(body.excelCellsByCase)) {
        if (!/^case_\d+$/.test(caseId) || !cellMap || typeof cellMap !== 'object') continue;
        normalizedExcelByCase[caseId] = {};
        for (const [cellKey, rawVal] of Object.entries(cellMap)) {
          if (/^[A-Z]{1,2}\d{1,2}$/i.test(cellKey)) {
            normalizedExcelByCase[caseId][cellKey.toUpperCase()] = String(rawVal ?? '').slice(0, 200);
          }
        }
      }
    }

    const tabSwitchCount = Math.max(0, Math.min(999, Number(body.tabSwitchCount ?? 0)));

    const evaluation = evaluateFullCandidateExam({
      mcqAnswers: normalizedMcq,
      shortAnswers: normalizedShort,
      essayAnswers: normalizedEssay,
      excelCellsByCase: normalizedExcelByCase,
      tabSwitchCount,
    });

    const submissionId = `RSU-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const nowIso = new Date(now).toISOString();

    const submission: CandidateSubmission = {
      id: submissionId,
      candidateKey: session.candidateKey,
      fullName: session.fullName,
      phone: session.phone,
      email: session.email,
      startedAt: new Date(session.startedAt).toISOString(),
      submittedAt: nowIso,
      durationUsedSeconds: elapsedSec,
      autoSubmittedByTimeout: timedOut,
      tabSwitchCount,
      mcqAnswers: normalizedMcq,
      mcqCorrectCount: evaluation.mcqCorrectCount,
      mcqTotalQuestions: evaluation.mcqTotalQuestions,
      mcqScore: evaluation.mcqScore,
      shortAnswers: normalizedShort,
      shortAnswerScore: evaluation.shortAnswerScore,
      essayAnswers: normalizedEssay,
      essayScore: evaluation.essayScore,
      personalitySummary: evaluation.personalitySummary,
      excelCellsByCase: normalizedExcelByCase,
      excelEvaluations: evaluation.excelEvaluations,
      excelCaseScores: evaluation.excelCaseScores,
      excelScore: evaluation.excelScore,
      totalWeightedScore: evaluation.totalWeightedScore,
      validationStatus: evaluation.validationStatus,
      recommendation: evaluation.recommendation,
      validatedAt: nowIso,
      validatedBy: 'Validasi Otomatis Sistem',
      interview: createDefaultInterview(),
      finalCombinedScore: null,
      sheetSynced: false,
      sheetSyncedAt: null,
      adminNotes: '',
    };

    delete db.activeSessions[candidateKey];
    db.submissions.unshift(submission);
    writeDatabase(db);

    const receipt: CandidateReceipt = {
      id: submission.id,
      fullName: submission.fullName,
      phone: submission.phone,
      email: submission.email,
      submittedAt: submission.submittedAt,
      autoSubmittedByTimeout: submission.autoSubmittedByTimeout,
    };

    res.json({ receipt });
  });

  // Public workspace status
  app.get('/api/workspace-status', (_req, res) => {
    const db = readDatabase();
    res.json({
      hasSpreadsheet: Boolean(db.workspaceConfig.spreadsheetId),
      spreadsheetTitle: db.workspaceConfig.spreadsheetTitle,
    });
  });

  // Admin Auth: check if initial admin credentials need setup
  app.get('/api/admin/auth-status', (_req, res) => {
    const envPassword = (process.env.ADMIN_PASSWORD ?? '').trim();
    const db = readDatabase();
    res.json({
      needsSetup: !envPassword && !db.adminCredential,
      envConfigured: Boolean(envPassword),
    });
  });

  // Admin Auth: one-time setup when no env password or stored credential exists
  app.post('/api/admin/setup', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isLoginRateLimited(clientIp)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan. Coba lagi beberapa menit.' });
      return;
    }

    const envPassword = (process.env.ADMIN_PASSWORD ?? '').trim();
    const db = readDatabase();
    if (envPassword || db.adminCredential) {
      res.status(403).json({ error: 'Akun Admin HR sudah dikonfigurasi.' });
      return;
    }

    const body = req.body as { username?: string; password?: string };
    const username = String(body.username ?? '').trim();
    const password = String(body.password ?? '');

    if (!/^[a-zA-Z0-9._-]{3,40}$/.test(username)) {
      res.status(400).json({
        error: 'Username harus 3–40 karakter (huruf, angka, titik, garis bawah, atau tanda hubung).',
      });
      return;
    }
    if (password.length < 6 || password.length > 100) {
      res.status(400).json({ error: 'Password minimal 6 karakter.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    db.adminCredential = {
      username,
      passwordSalt: salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    writeDatabase(db);

    const token = issueAdminToken(username);
    res.json({ token, username });
  });

  // Admin Auth: login with username & password
  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    if (isLoginRateLimited(clientIp)) {
      res.status(429).json({ error: 'Terlalu banyak percobaan masuk. Tunggu beberapa menit.' });
      return;
    }

    const body = req.body as { username?: string; password?: string };
    const username = String(body.username ?? '').trim();
    const password = String(body.password ?? '');

    if (!username || !password) {
      res.status(400).json({ error: 'Username dan password wajib diisi.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD ?? '';
    const envUsername = (process.env.ADMIN_USERNAME ?? 'admin').trim();

    if (envPassword) {
      const userMatch = timingSafeEqualString(username.toLowerCase(), envUsername.toLowerCase());
      const passMatch = timingSafeEqualString(password, envPassword);
      if (!userMatch || !passMatch) {
        res.status(401).json({ error: 'Username atau password Admin HR salah.' });
        return;
      }
      const token = issueAdminToken(envUsername);
      res.json({ token, username: envUsername });
      return;
    }

    const db = readDatabase();
    if (!db.adminCredential) {
      res.status(409).json({ error: 'Akun Admin HR belum dibuat. Lakukan pengaturan awal terlebih dahulu.' });
      return;
    }

    const userMatch = timingSafeEqualString(
      username.toLowerCase(),
      db.adminCredential.username.toLowerCase()
    );
    const computedHash = hashPassword(password, db.adminCredential.passwordSalt);
    const passMatch = timingSafeEqualString(computedHash, db.adminCredential.passwordHash);

    if (!userMatch || !passMatch) {
      res.status(401).json({ error: 'Username atau password Admin HR salah.' });
      return;
    }

    const token = issueAdminToken(db.adminCredential.username);
    res.json({ token, username: db.adminCredential.username });
  });

  // Admin: fetch all submissions, workspace config, and answer key
  app.get('/api/admin/dashboard', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const db = readDatabase();
    const normalizedSubmissions = db.submissions.map((s) => ({
      ...s,
      interview: s.interview ?? createDefaultInterview(),
      finalCombinedScore: s.finalCombinedScore ?? null,
    }));
    res.json({
      adminUsername: req.adminUsername,
      submissions: normalizedSubmissions,
      workspaceConfig: db.workspaceConfig,
      mcqBank: MCQ_BANK,
    });
  });

  // Admin: save Google Spreadsheet configuration
  app.post('/api/admin/spreadsheet/config', requireAdminAuth, (req, res) => {
    const body = req.body as {
      spreadsheetId?: string | null;
      spreadsheetUrl?: string | null;
      spreadsheetTitle?: string | null;
      lastSyncedAt?: string | null;
    };

    const db = readDatabase();
    if (body.spreadsheetId !== undefined) {
      db.workspaceConfig.spreadsheetId = body.spreadsheetId ? String(body.spreadsheetId).trim() : null;
    }
    if (body.spreadsheetUrl !== undefined) {
      db.workspaceConfig.spreadsheetUrl = body.spreadsheetUrl ? String(body.spreadsheetUrl).trim() : null;
    }
    if (body.spreadsheetTitle !== undefined) {
      db.workspaceConfig.spreadsheetTitle = body.spreadsheetTitle ? String(body.spreadsheetTitle).trim() : null;
    }
    if (body.lastSyncedAt !== undefined) {
      db.workspaceConfig.lastSyncedAt = body.lastSyncedAt;
    }

    writeDatabase(db);
    res.json({ workspaceConfig: db.workspaceConfig });
  });

  // Admin: update submission validation, interview assessment, or Google Sheet sync status
  app.patch('/api/admin/submissions/:id', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    const { id } = req.params;
    const body = req.body as {
      validationStatus?: ValidationStatus;
      recommendation?: RecommendationStatus;
      adminNotes?: string;
      sheetSynced?: boolean;
      sheetSyncedAt?: string | null;
      validatedBy?: string;
      interview?: Partial<InterviewAssessment>;
    };

    const db = readDatabase();
    const index = db.submissions.findIndex((s) => s.id === id);
    if (index === -1) {
      res.status(404).json({ error: 'Data kandidat tidak ditemukan.' });
      return;
    }

    const current = db.submissions[index];
    const baseInterview = current.interview ?? createDefaultInterview();
    let nextInterview = baseInterview;
    let nextFinalCombinedScore = current.finalCombinedScore ?? null;

    if (body.interview && typeof body.interview === 'object') {
      const nextCriteria = {
        komunikasiEtika: clampRating(
          body.interview.criteria?.komunikasiEtika ?? baseInterview.criteria.komunikasiEtika
        ),
        kejujuranIntegritas: clampRating(
          body.interview.criteria?.kejujuranIntegritas ?? baseInterview.criteria.kejujuranIntegritas
        ),
        penguasaanKeuangan: clampRating(
          body.interview.criteria?.penguasaanKeuangan ?? baseInterview.criteria.penguasaanKeuangan
        ),
        ketahananTekanan: clampRating(
          body.interview.criteria?.ketahananTekanan ?? baseInterview.criteria.ketahananTekanan
        ),
        motivasiLoyalitas: clampRating(
          body.interview.criteria?.motivasiLoyalitas ?? baseInterview.criteria.motivasiLoyalitas
        ),
      };

      const totalStars =
        nextCriteria.komunikasiEtika +
        nextCriteria.kejujuranIntegritas +
        nextCriteria.penguasaanKeuangan +
        nextCriteria.ketahananTekanan +
        nextCriteria.motivasiLoyalitas;
      const computedInterviewScore = Math.round((totalStars / 25) * 100);
      const allowedRecs: InterviewRecommendation[] = [
        'BELUM_INTERVIEW',
        'DIREKOMENDASIKAN',
        'CADANGAN',
        'TIDAK_DIREKOMENDASIKAN',
      ];
      const rawRec = body.interview.interviewRecommendation;
      const nextRec: InterviewRecommendation =
        rawRec && allowedRecs.includes(rawRec)
          ? rawRec
          : totalStars > 0
            ? computedInterviewScore >= 75
              ? 'DIREKOMENDASIKAN'
              : computedInterviewScore >= 60
                ? 'CADANGAN'
                : 'TIDAK_DIREKOMENDASIKAN'
            : 'BELUM_INTERVIEW';

      const conducted =
        typeof body.interview.conducted === 'boolean'
          ? body.interview.conducted
          : totalStars > 0;

      nextInterview = {
        conducted,
        interviewDate: String(
          body.interview.interviewDate ??
            baseInterview.interviewDate ??
            new Date().toISOString().slice(0, 10)
        ).slice(0, 32),
        interviewerName: String(
          body.interview.interviewerName ?? baseInterview.interviewerName ?? req.adminUsername ?? ''
        ).slice(0, 80),
        criteria: nextCriteria,
        interviewScore: computedInterviewScore,
        interviewRecommendation: nextRec,
        interviewNotes: String(
          body.interview.interviewNotes ?? baseInterview.interviewNotes ?? ''
        ).slice(0, 1500),
        updatedAt: new Date().toISOString(),
      };

      nextFinalCombinedScore = conducted
        ? Math.round(current.totalWeightedScore * 0.6 + computedInterviewScore * 0.4)
        : null;
    }

    const updated: CandidateSubmission = {
      ...current,
      ...(body.validationStatus ? { validationStatus: body.validationStatus, validatedAt: new Date().toISOString() } : {}),
      ...(body.recommendation ? { recommendation: body.recommendation } : {}),
      ...(body.adminNotes !== undefined ? { adminNotes: String(body.adminNotes).slice(0, 1000) } : {}),
      ...(typeof body.sheetSynced === 'boolean' ? { sheetSynced: body.sheetSynced } : {}),
      ...(body.sheetSyncedAt !== undefined ? { sheetSyncedAt: body.sheetSyncedAt } : {}),
      ...(body.validatedBy ? { validatedBy: body.validatedBy } : body.validationStatus ? { validatedBy: req.adminUsername ?? 'Admin HR' } : {}),
      interview: nextInterview,
      finalCombinedScore: nextFinalCombinedScore,
    };

    db.submissions[index] = updated;
    writeDatabase(db);
    res.json({ submission: updated });
  });

  // Admin: mark multiple submissions as synced to Google Sheets
  app.post('/api/admin/submissions/mark-synced', requireAdminAuth, (req, res) => {
    const body = req.body as { ids?: string[]; syncedAt?: string };
    const ids = Array.isArray(body.ids) ? body.ids : [];
    const syncedAt = body.syncedAt ?? new Date().toISOString();

    const db = readDatabase();
    db.submissions = db.submissions.map((sub) =>
      ids.includes(sub.id)
        ? { ...sub, sheetSynced: true, sheetSyncedAt: syncedAt }
        : sub
    );
    db.workspaceConfig.lastSyncedAt = syncedAt;
    writeDatabase(db);
    res.json({ submissions: db.submissions, workspaceConfig: db.workspaceConfig });
  });

  // Admin: delete candidate submission (allows re-testing)
  app.delete('/api/admin/submissions/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = readDatabase();
    const target = db.submissions.find((s) => s.id === id);
    if (!target) {
      res.status(404).json({ error: 'Data kandidat tidak ditemukan.' });
      return;
    }
    db.submissions = db.submissions.filter((s) => s.id !== id);
    delete db.activeSessions[target.candidateKey];
    writeDatabase(db);
    res.json({ ok: true });
  });

  // Admin: export offline CSV spreadsheet
  app.get('/api/admin/export-csv', requireAdminAuth, (_req, res) => {
    const db = readDatabase();
    const headers = [
      'ID Ujian',
      'Waktu Selesai',
      'Nama Lengkap',
      'No. HP',
      'Email',
      'Durasi (Detik)',
      'Benar PG (/30)',
      'Skor PG (%)',
      'Skor Isian',
      'Skor Essay',
      'Skor Excel Total (%)',
      'Excel Kasus 1',
      'Excel Kasus 2',
      'Excel Kasus 3',
      'Excel Kasus 4',
      'Excel Kasus 5',
      'Skor Akhir Tes',
      'Rekomendasi Tes',
      'Skor Interview HR',
      'Rekomendasi Interview',
      'Skor Gabungan Akhir',
      'Status Validasi',
      'Sinkron Google Sheets',
      'Profil Kepribadian',
    ];

    const rows = db.submissions.map((s) =>
      [
        s.id,
        s.submittedAt,
        s.fullName,
        s.phone,
        s.email,
        s.durationUsedSeconds,
        s.mcqCorrectCount,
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

    const csvContent = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="rekrutmen-rsu-trimedika-ketapang.csv"'
    );
    res.send(csvContent);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build files not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
