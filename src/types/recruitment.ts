export type QuestionCategory =
  | 'Berhitung & Kembalian'
  | 'POS, EDC & QRIS'
  | 'Pelayanan Pelanggan'
  | 'SOP & Kejujuran Kas'
  | 'Ketelitian & Logika'
  | 'Keuangan & Akuntansi';

export interface McqQuestionClient {
  id: number;
  category: QuestionCategory;
  question: string;
  options: string[];
}

export interface McqQuestionServer extends McqQuestionClient {
  correctIndex: number;
  explanation: string;
}

export interface ShortAnswerPrompt {
  id: string;
  title: string;
  scenario: string;
  placeholder: string;
  trait: string;
  keywords: string[];
}

export interface EssayPrompt {
  id: string;
  title: string;
  prompt: string;
  minWords: number;
  trait: string;
  rubricKeywords: string[];
}

export interface ExcelCellTemplate {
  raw: string;
  readOnly?: boolean;
  format?: 'currency' | 'number' | 'text';
  align?: 'left' | 'right' | 'center';
  bold?: boolean;
  highlight?: 'header' | 'input' | 'target';
}

export interface ExcelTaskSpec {
  caseId: string;
  cell: string;
  label: string;
  description: string;
  expectedValue: number | string;
  requiresFormula: boolean;
  formulaExample: string;
  points: number;
}

export interface ExcelStudyCase {
  id: string;
  number: number;
  title: string;
  subtitle: string;
  columns: readonly string[];
  rowCount: number;
  initialGrid: Record<string, ExcelCellTemplate>;
  tasks: ExcelTaskSpec[];
}

export interface ExcelCellEvaluation {
  caseId: string;
  caseTitle: string;
  cell: string;
  label: string;
  rawFormula: string;
  computedValue: string | number | null;
  expectedValue: string | number;
  usedFormula: boolean;
  isCorrect: boolean;
  pointsEarned: number;
  maxPoints: number;
}

export interface CandidateSession {
  sessionToken: string;
  candidateKey: string;
  fullName: string;
  phone: string;
  email: string;
  startedAt: number;
  expiresAt: number;
  durationSeconds: number;
}

export interface CandidateReceipt {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  submittedAt: string;
  autoSubmittedByTimeout: boolean;
}

export interface PersonalitySummary {
  integrity: number;
  accuracy: number;
  serviceOrientation: number;
  stressResilience: number;
  overallLabel: string;
  notes: string;
}

export type ValidationStatus =
  | 'TERVALIDASI_LULUS'
  | 'TERVALIDASI_CADANGAN'
  | 'TERVALIDASI_TIDAK_LULUS'
  | 'MENUNGGU_VALIDASI';

export type RecommendationStatus = 'LULUS' | 'DIPERTIMBANGKAN' | 'TIDAK_LULUS';

export type InterviewRecommendation =
  | 'BELUM_INTERVIEW'
  | 'DIREKOMENDASIKAN'
  | 'CADANGAN'
  | 'TIDAK_DIREKOMENDASIKAN';

export interface InterviewCriteria {
  komunikasiEtika: number;
  kejujuranIntegritas: number;
  penguasaanKeuangan: number;
  ketahananTekanan: number;
  motivasiLoyalitas: number;
}

export interface InterviewAssessment {
  conducted: boolean;
  interviewDate: string;
  interviewerName: string;
  criteria: InterviewCriteria;
  interviewScore: number;
  interviewRecommendation: InterviewRecommendation;
  interviewNotes: string;
  updatedAt: string | null;
}

export interface CandidateSubmission {
  id: string;
  candidateKey: string;
  fullName: string;
  phone: string;
  email: string;
  startedAt: string;
  submittedAt: string;
  durationUsedSeconds: number;
  autoSubmittedByTimeout: boolean;
  tabSwitchCount: number;
  mcqAnswers: Record<number, number>;
  mcqCorrectCount: number;
  mcqTotalQuestions: number;
  mcqScore: number;
  shortAnswers: Record<string, string>;
  shortAnswerScore: number;
  essayAnswers: Record<string, string>;
  essayScore: number;
  personalitySummary: PersonalitySummary;
  excelCellsByCase: Record<string, Record<string, string>>;
  excelEvaluations: ExcelCellEvaluation[];
  excelCaseScores: Record<string, number>;
  excelScore: number;
  totalWeightedScore: number;
  validationStatus: ValidationStatus;
  recommendation: RecommendationStatus;
  validatedAt: string | null;
  validatedBy: string;
  interview: InterviewAssessment;
  finalCombinedScore: number | null;
  sheetSynced: boolean;
  sheetSyncedAt: string | null;
  adminNotes: string;
}

export interface WorkspaceConfig {
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  spreadsheetTitle: string | null;
  lastSyncedAt: string | null;
}
