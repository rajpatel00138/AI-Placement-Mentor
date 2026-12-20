import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "fs";
import path from "path";

const SEED_SOURCE = "irt_seed_v1";
const DEV_ENDPOINT_ID = "ep-withered-field-b4seija4";
const PROD_ENDPOINT_ID = "ep-long-lake-b46sztwd";
const ALLOWED_CATEGORIES: readonly string[] = ["dbms", "os", "cn", "dsa", "technical"];
const PER_CATEGORY = 8;
const EXPECTED_DIFFICULTY: Record<string, number> = { easy: 15, medium: 15, hard: 10 };
// IRT values below are INITIAL PRIORS, not calibrated parameters.
// difficulty: heuristic prior (easy -1, medium 0, hard +1).
// discrimination: default prior (1.0) for every question.
// Calibrated values must come from pilot response data, not from this script.
const DIFFICULTY_PRIOR: Record<string, number> = { easy: -1, medium: 0, hard: 1 };
const DEFAULT_DISCRIMINATION = 1.0;

type BankQuestion = {
  id: string;
  category: string;
  question: string;
  options: string[];
  correctAnswer: string;
  difficulty: string;
  difficultyPrior: number;
};

// Returns only the endpoint ID (e.g. "ep-abc123"). Never returns or prints credentials.
function endpointIdFromUrl(url: string): string {
  const host = new URL(url).hostname;
  return host.split(".")[0].replace(/-pooler$/, "");
}

function assertDevEndpoint(url: string): string {
  const id = endpointIdFromUrl(url);
  if (id === PROD_ENDPOINT_ID) {
    throw new Error("Refusing to run: DATABASE_URL points to the PRODUCTION endpoint.");
  }
  if (id !== DEV_ENDPOINT_ID) {
    throw new Error(`Refusing to run: endpoint "${id}" is not the expected dev-irt endpoint.`);
  }
  return id;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function loadBank(): BankQuestion[] {
  // Run from the project root so this relative path resolves.
  const file = path.resolve("scripts/data/interviewQuestionBank.json");
  const raw: unknown = JSON.parse(readFileSync(file, "utf8"));
  return validateBank(raw);
}

function validateBank(raw: unknown): BankQuestion[] {
  // Structural checks first, before any property of an entry is read.
  if (!Array.isArray(raw)) {
    throw new Error("Bank validation failed: JSON root must be an array.");
  }
  const structural: string[] = [];
  raw.forEach((entry, i) => {
    if (!isRecord(entry)) structural.push(`entry #${i + 1}: must be a non-null object`);
  });
  if (structural.length > 0) {
    throw new Error("Bank validation failed:\n- " + structural.join("\n- "));
  }

  const bank = raw as BankQuestion[];
  const errors: string[] = [];
  const total = PER_CATEGORY * ALLOWED_CATEGORIES.length;
  if (bank.length !== total) errors.push(`Expected ${total} questions, found ${bank.length}`);

  const ids = new Set<string>();
  const texts = new Set<string>();

  bank.forEach((q, i) => {
    const label = isNonEmptyString(q.id) ? q.id : `entry #${i + 1}`;

    if (!isNonEmptyString(q.id)) {
      errors.push(`${label}: id is empty`);
    } else {
      if (ids.has(q.id)) errors.push(`${label}: duplicate id`);
      ids.add(q.id);
    }

    if (!isNonEmptyString(q.question)) {
      errors.push(`${label}: question is empty`);
    } else {
      if (texts.has(q.question)) errors.push(`${label}: duplicate question text`);
      texts.add(q.question);
    }

    if (!ALLOWED_CATEGORIES.includes(q.category)) {
      errors.push(`${label}: invalid category "${q.category}"`);
    } else if (isNonEmptyString(q.id) && !q.id.startsWith(`${q.category}-`)) {
      errors.push(`${label}: id prefix must match category "${q.category}"`);
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      errors.push(`${label}: must have exactly 4 options`);
    } else {
      if (!q.options.every(isNonEmptyString)) {
        errors.push(`${label}: every option must be a non-empty string`);
      }
      if (new Set(q.options).size !== 4) errors.push(`${label}: options must be distinct`);
      if (!isNonEmptyString(q.correctAnswer)) {
        errors.push(`${label}: correctAnswer is empty`);
      } else if (!q.options.includes(q.correctAnswer)) {
        errors.push(`${label}: correctAnswer must exactly match one option`);
      }
    }

    if (typeof q.difficulty !== "string" || !Object.hasOwn(DIFFICULTY_PRIOR, q.difficulty)) {
      errors.push(`${label}: invalid difficulty "${String(q.difficulty)}"`);
    } else if (DIFFICULTY_PRIOR[q.difficulty] !== q.difficultyPrior) {
      errors.push(`${label}: difficultyPrior does not match difficulty`);
    }
  });

  for (const cat of ALLOWED_CATEGORIES) {
    const n = bank.filter((q) => q.category === cat).length;
    if (n !== PER_CATEGORY) errors.push(`Category ${cat}: expected ${PER_CATEGORY}, found ${n}`);
  }
  for (const [level, expected] of Object.entries(EXPECTED_DIFFICULTY)) {
    const n = bank.filter((q) => q.difficulty === level).length;
    if (n !== expected) errors.push(`Difficulty ${level}: expected ${expected}, found ${n}`);
  }

  if (errors.length > 0) {
    throw new Error("Bank validation failed:\n- " + errors.join("\n- "));
  }
  return bank;
}

function createClient(url: string): PrismaClient {
  const adapter = new PrismaPg({ connectionString: url });
  return new PrismaClient({ adapter });
}

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");

  // Guard runs before any connection is opened.
  const endpointId = assertDevEndpoint(url);

  const bank = loadBank();
  const ids = bank.map((q) => q.id);

  console.log(`Endpoint verified: dev-irt (${endpointId}).`);
  console.log(`Bank validated: ${bank.length} questions. Source tag: ${SEED_SOURCE}.`);
  console.log("IRT values are initial priors, not calibrated parameters.");

  const prisma = createClient(url);
  try {
    // Planning step: SELECT and COUNT only, no writes.
    const existing = await prisma.interviewQuestion.findMany({
      where: { id: { in: ids } },
      select: { id: true, source: true },
    });
    const foreign = existing.filter((r) => r.source !== SEED_SOURCE);
    const toUpdate = existing.length - foreign.length;
    const toCreate = ids.length - existing.length;
    const responseCount = await prisma.interviewResponse.count({
      where: { questionId: { in: ids } },
    });

    console.log(`Plan: create ${toCreate}, update ${toUpdate}.`);
    console.log(`Rows with a different source sharing these ids: ${foreign.length}.`);
    console.log(`Responses referencing these ids: ${responseCount}.`);

    if (foreign.length > 0) {
      throw new Error("Abort: ids collide with rows from a different source.");
    }
    if (responseCount > 0) {
      throw new Error("Abort: responses exist for seeded questions; re-seeding would overwrite calibration inputs.");
    }

    if (!apply) {
      console.log("DRY RUN: only SELECT/COUNT queries ran. Nothing was written. Re-run with --apply to write.");
      return;
    }

    const ops = bank.map((q) => {
      const data = {
        question: q.question,
        options: q.options,
        correctAnswer: q.correctAnswer,
        topic: q.category,
        interviewType: q.category,
        difficulty: DIFFICULTY_PRIOR[q.difficulty],
        discrimination: DEFAULT_DISCRIMINATION,
        source: SEED_SOURCE,
      };
      return prisma.interviewQuestion.upsert({
        where: { id: q.id },
        create: { id: q.id, ...data },
        update: data,
      });
    });

    await prisma.$transaction(ops);

    const total = await prisma.interviewQuestion.count({ where: { source: SEED_SOURCE } });
    console.log(`Done. Rows with source=${SEED_SOURCE}: ${total}.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
