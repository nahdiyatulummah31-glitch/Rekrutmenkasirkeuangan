import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  type Auth,
  type User,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CandidateSubmission } from '../types/recruitment.ts';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets',
];

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
const provider = new GoogleAuthProvider();
SCOPES.forEach((scope) => provider.addScope(scope));

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = firebaseConfig.firestoreDatabaseId
    ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
    : getFirestore(app);
} catch {
  app = null;
  auth = null;
  db = null;
}

export { app, auth, db };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: (user: User | null) => void
) => {
  if (!auth) {
    return () => {};
  }
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.(user);
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.(null);
    }
  });
};

export const googleSignIn = async (): Promise<{
  user: User;
  accessToken: string;
} | null> => {
  if (!auth) {
    throw new Error('Integrasi Google Auth belum tersedia di domain ini.');
  }
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    return { user: result.user, accessToken: cachedAccessToken ?? '' };
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => cachedAccessToken;

export const logoutGoogle = async (): Promise<void> => {
  if (auth) {
    await auth.signOut();
  }
  cachedAccessToken = null;
};

interface GoogleSpreadsheetMetadata {
  spreadsheetId: string;
  spreadsheetUrl: string;
  properties: { title: string };
  sheets: Array<{ properties: { sheetId: number; title: string } }>;
}

async function parseGoogleError(res: Response, fallback: string): Promise<string> {
  try {
    const errJson = (await res.json()) as { error?: { message?: string } };
    return errJson.error?.message || fallback;
  } catch {
    return fallback;
  }
}

export async function createRecruitmentSpreadsheet(
  accessToken: string,
  title = 'Database Rekrutmen Staff Keuangan Kasir — RSU Trimedika Ketapang'
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
}> {
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title,
        locale: 'id_ID',
      },
      sheets: [
        { properties: { title: 'Hasil_Kandidat', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Evaluasi_Kepribadian', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Tes_Excel_5_Kasus', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Penilaian_Interview', gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  if (!createRes.ok) {
    throw new Error(await parseGoogleError(createRes, 'Gagal membuat Google Spreadsheet baru.'));
  }

  const created = (await createRes.json()) as GoogleSpreadsheetMetadata;

  await ensureHeaderRows(accessToken, created.spreadsheetId);

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${created.spreadsheetId}/edit`,
    spreadsheetTitle: created.properties?.title || title,
  };
}

export async function verifySpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<GoogleSpreadsheetMetadata> {
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    throw new Error(
      await parseGoogleError(res, 'Tidak dapat mengakses Spreadsheet ID tersebut.')
    );
  }
  return (await res.json()) as GoogleSpreadsheetMetadata;
}

async function ensureTabsExist(
  accessToken: string,
  spreadsheetId: string,
  requiredTabs: string[]
): Promise<void> {
  const meta = await verifySpreadsheetMetadata(accessToken, spreadsheetId);
  const existingTitles = new Set(meta.sheets.map((s) => s.properties.title));
  const missingTabs = requiredTabs.filter((tab) => !existingTitles.has(tab));

  if (missingTabs.length === 0) return;

  const batchRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: missingTabs.map((tabTitle) => ({
          addSheet: {
            properties: {
              title: tabTitle,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    }
  );

  if (!batchRes.ok) {
    throw new Error(await parseGoogleError(batchRes, 'Gagal menyiapkan tab worksheet.'));
  }
}

async function ensureHeaderRows(
  accessToken: string,
  spreadsheetId: string
): Promise<void> {
  await ensureTabsExist(accessToken, spreadsheetId, [
    'Hasil_Kandidat',
    'Evaluasi_Kepribadian',
    'Tes_Excel_5_Kasus',
    'Penilaian_Interview',
  ]);

  const body = {
    valueInputOption: 'USER_ENTERED',
    data: [
      {
        range: 'Hasil_Kandidat!A1:R1',
        values: [
          [
            'ID Ujian',
            'Waktu Submit',
            'Nama Lengkap',
            'No. HP',
            'Email',
            'Durasi (Detik)',
            'Pindah Tab',
            'Benar PG',
            'Skor PG (%)',
            'Skor Isian',
            'Skor Essay',
            'Skor Excel (%)',
            'Skor Tes Akhir',
            'Rekomendasi Tes',
            'Skor Interview',
            'Rekomendasi Interview',
            'Skor Gabungan Akhir',
            'Status Validasi',
          ],
        ],
      },
      {
        range: 'Evaluasi_Kepribadian!A1:N1',
        values: [
          [
            'ID Ujian',
            'Nama Lengkap',
            'No. HP',
            'Email',
            'Integritas (%)',
            'Ketelitian (%)',
            'Pelayanan (%)',
            'Ketahanan Stres (%)',
            'Isian 1 (Selisih Kas)',
            'Isian 2 (Antrean Pasien)',
            'Isian 3 (Kuitansi)',
            'Essay 1',
            'Essay 2',
            'Essay 3',
          ],
        ],
      },
      {
        range: 'Tes_Excel_5_Kasus!A1:I1',
        values: [
          [
            'ID Ujian',
            'Nama Lengkap',
            'Skor Excel Total (%)',
            'Kasus 1 (Rawat Jalan)',
            'Kasus 2 (Rekonsiliasi Shift)',
            'Kasus 3 (Farmasi IGD)',
            'Kasus 4 (Kas Kecil)',
            'Kasus 5 (Jasa Medis)',
            'Catatan Evaluasi Sel',
          ],
        ],
      },
      {
        range: 'Penilaian_Interview!A1:M1',
        values: [
          [
            'ID Ujian',
            'Nama Lengkap',
            'Tanggal Interview',
            'Pewawancara HR',
            'Komunikasi & Etika (1-5)',
            'Kejujuran & Integritas (1-5)',
            'Penguasaan Keuangan (1-5)',
            'Ketahanan Tekanan (1-5)',
            'Motivasi & Loyalitas (1-5)',
            'Skor Interview (%)',
            'Rekomendasi Interview',
            'Skor Gabungan Akhir',
            'Catatan Interview HR',
          ],
        ],
      },
    ],
  };

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (!res.ok) {
    throw new Error(await parseGoogleError(res, 'Gagal menulis header Spreadsheet.'));
  }
}

export async function syncSubmissionsToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  submissions: CandidateSubmission[]
): Promise<void> {
  await ensureHeaderRows(accessToken, spreadsheetId);

  const hasilRows = submissions.map((s) => [
    s.id,
    new Date(s.submittedAt).toLocaleString('id-ID'),
    s.fullName,
    s.phone,
    s.email,
    s.durationUsedSeconds,
    s.tabSwitchCount,
    `${s.mcqCorrectCount}/${s.mcqTotalQuestions}`,
    s.mcqScore,
    s.shortAnswerScore,
    s.essayScore,
    s.excelScore,
    s.totalWeightedScore,
    s.recommendation,
    s.interview?.conducted ? s.interview.interviewScore : '-',
    s.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW',
    s.finalCombinedScore ?? '-',
    s.validationStatus,
  ]);

  const kepribadianRows = submissions.map((s) => [
    s.id,
    s.fullName,
    s.phone,
    s.email,
    s.personalitySummary.integrity,
    s.personalitySummary.accuracy,
    s.personalitySummary.serviceOrientation,
    s.personalitySummary.stressResilience,
    s.shortAnswers['isian_1'] ?? '',
    s.shortAnswers['isian_2'] ?? '',
    s.shortAnswers['isian_3'] ?? '',
    s.essayAnswers['essay_1'] ?? '',
    s.essayAnswers['essay_2'] ?? '',
    s.essayAnswers['essay_3'] ?? '',
  ]);

  const excelRows = submissions.map((s) => {
    const correctCells = s.excelEvaluations.filter((e) => e.isCorrect).length;
    return [
      s.id,
      s.fullName,
      s.excelScore,
      s.excelCaseScores?.case_1 ?? 0,
      s.excelCaseScores?.case_2 ?? 0,
      s.excelCaseScores?.case_3 ?? 0,
      s.excelCaseScores?.case_4 ?? 0,
      s.excelCaseScores?.case_5 ?? 0,
      `${correctCells}/${s.excelEvaluations.length} sel rumus tepat`,
    ];
  });

  const interviewRows = submissions.map((s) => [
    s.id,
    s.fullName,
    s.interview?.interviewDate || '-',
    s.interview?.interviewerName || '-',
    s.interview?.criteria?.komunikasiEtika ?? 0,
    s.interview?.criteria?.kejujuranIntegritas ?? 0,
    s.interview?.criteria?.penguasaanKeuangan ?? 0,
    s.interview?.criteria?.ketahananTekanan ?? 0,
    s.interview?.criteria?.motivasiLoyalitas ?? 0,
    s.interview?.conducted ? s.interview.interviewScore : 0,
    s.interview?.interviewRecommendation ?? 'BELUM_INTERVIEW',
    s.finalCombinedScore ?? '-',
    s.interview?.interviewNotes ?? '',
  ]);

  await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ranges: [
          'Hasil_Kandidat!A2:R1000',
          'Evaluasi_Kepribadian!A2:N1000',
          'Tes_Excel_5_Kasus!A2:I1000',
          'Penilaian_Interview!A2:M1000',
        ],
      }),
    }
  );

  if (submissions.length === 0) return;

  const updateRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: `Hasil_Kandidat!A2:R${hasilRows.length + 1}`, values: hasilRows },
          {
            range: `Evaluasi_Kepribadian!A2:N${kepribadianRows.length + 1}`,
            values: kepribadianRows,
          },
          { range: `Tes_Excel_5_Kasus!A2:I${excelRows.length + 1}`, values: excelRows },
          { range: `Penilaian_Interview!A2:M${interviewRows.length + 1}`, values: interviewRows },
        ],
      }),
    }
  );

  if (!updateRes.ok) {
    throw new Error(await parseGoogleError(updateRes, 'Gagal menyinkronkan data ke Google Sheets.'));
  }
}
