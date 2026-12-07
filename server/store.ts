import fs from 'fs';
import path from 'path';
import type {
  CandidateSession,
  CandidateSubmission,
  WorkspaceConfig,
} from '../src/types/recruitment.ts';

export interface StoredAdminCredential {
  username: string;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
}

interface PersistedDatabase {
  submissions: CandidateSubmission[];
  activeSessions: Record<string, CandidateSession>;
  workspaceConfig: WorkspaceConfig;
  adminCredential: StoredAdminCredential | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'spreadsheet_db.json');

const DEFAULT_DB: PersistedDatabase = {
  submissions: [],
  activeSessions: {},
  workspaceConfig: {
    spreadsheetId: null,
    spreadsheetUrl: null,
    spreadsheetTitle: null,
    lastSyncedAt: null,
  },
  adminCredential: null,
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readDatabase(): PersistedDatabase {
  ensureDataDir();
  if (!fs.existsSync(DB_FILE)) {
    writeDatabase(DEFAULT_DB);
    return structuredClone(DEFAULT_DB);
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<PersistedDatabase>;
    return {
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
      activeSessions: parsed.activeSessions ?? {},
      workspaceConfig: {
        ...DEFAULT_DB.workspaceConfig,
        ...(parsed.workspaceConfig ?? {}),
      },
      adminCredential: parsed.adminCredential ?? null,
    };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

export function writeDatabase(db: PersistedDatabase): void {
  ensureDataDir();
  const tempPath = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tempPath, DB_FILE);
}
