import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

const DRIZZLE_DIR = path.resolve(import.meta.dirname, "../../drizzle");

interface JournalEntry {
  idx: number;
  tag: string;
}

interface Journal {
  entries: JournalEntry[];
}

function loadMigrations(): string[] {
  const journalRaw = fs.readFileSync(
    path.join(DRIZZLE_DIR, "meta/_journal.json"),
    "utf8"
  );
  const journal = JSON.parse(journalRaw) as Journal;
  return journal.entries.map((entry) =>
    fs.readFileSync(path.join(DRIZZLE_DIR, `${entry.tag}.sql`), "utf8")
  );
}

function applySqlWithBreakpoints(db: DatabaseSync, sqlText: string): void {
  const statements = sqlText
    .split("--> statement-breakpoint")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  for (const statement of statements) {
    db.exec(statement);
  }
}

function toSqlInputValue(value: unknown): SQLInputValue {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (value instanceof Date) {
    return value.getTime();
  }
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "bigint"
  ) {
    return value;
  }
  if (value instanceof Uint8Array) {
    return value;
  }
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  throw new TypeError(`Unsupported D1 bind value type: ${typeof value}`);
}

function makeMeta(
  changes = 0,
  lastRowId = 0,
  rowsRead = 0
): D1Meta & Record<string, unknown> {
  return {
    duration: 0,
    size_after: 0,
    rows_read: rowsRead,
    rows_written: changes,
    last_row_id: lastRowId,
    changed_db: changes > 0,
    changes,
  };
}

function isReadLikeStatement(query: string): boolean {
  const normalized = query.trimStart().toUpperCase();
  return (
    normalized.startsWith("SELECT") ||
    normalized.startsWith("PRAGMA") ||
    normalized.startsWith("WITH") ||
    normalized.startsWith("EXPLAIN") ||
    normalized.includes(" RETURNING ")
  );
}

class SqliteD1PreparedStatement implements D1PreparedStatement {
  private readonly sqlite: DatabaseSync;
  private readonly query: string;
  private readonly values: readonly SQLInputValue[];

  constructor(
    sqlite: DatabaseSync,
    query: string,
    values: readonly SQLInputValue[] = []
  ) {
    this.sqlite = sqlite;
    this.query = query;
    this.values = values;
  }

  bind(...values: unknown[]): D1PreparedStatement {
    return new SqliteD1PreparedStatement(
      this.sqlite,
      this.query,
      values.map(toSqlInputValue)
    );
  }

  async first<T = unknown>(colName: string): Promise<T | null>;
  async first<T = Record<string, unknown>>(): Promise<T | null>;
  async first<T = unknown>(colName?: string): Promise<T | null> {
    const stmt = this.sqlite.prepare(this.query);
    const row = stmt.get(...this.values) as Record<string, unknown> | undefined;
    if (!row) {
      return null;
    }
    if (colName !== undefined) {
      return (row[colName] ?? null) as T | null;
    }
    return row as T;
  }

  async run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const stmt = this.sqlite.prepare(this.query);
    if (isReadLikeStatement(this.query)) {
      const rows = stmt.all(...this.values) as T[];
      return {
        results: rows,
        success: true,
        meta: makeMeta(0, 0, rows.length),
      };
    }
    const result = stmt.run(...this.values);
    return {
      results: [],
      success: true,
      meta: makeMeta(Number(result.changes), Number(result.lastInsertRowid), 0),
    };
  }

  async all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    const stmt = this.sqlite.prepare(this.query);
    if (!isReadLikeStatement(this.query)) {
      const result = stmt.run(...this.values);
      return {
        results: [],
        success: true,
        meta: makeMeta(
          Number(result.changes),
          Number(result.lastInsertRowid),
          0
        ),
      };
    }
    const rows = stmt.all(...this.values) as T[];
    return {
      results: rows,
      success: true,
      meta: makeMeta(0, 0, rows.length),
    };
  }

  async raw<T = unknown[]>(options: {
    columnNames: true;
  }): Promise<[string[], ...T[]]>;
  async raw<T = unknown[]>(options?: { columnNames?: false }): Promise<T[]>;
  async raw<T = unknown[]>(options?: {
    columnNames?: boolean;
  }): Promise<T[] | [string[], ...T[]]> {
    const stmt = this.sqlite.prepare(this.query);
    stmt.setReturnArrays(true);
    const valuesRows = stmt.all(...this.values) as T[];
    if (options?.columnNames) {
      const columnNames = stmt.columns().map((col) => col.name);
      return [columnNames, ...valuesRows];
    }
    return valuesRows;
  }

  executeSync<T = Record<string, unknown>>(): D1Result<T> {
    const stmt = this.sqlite.prepare(this.query);
    if (isReadLikeStatement(this.query)) {
      const rows = stmt.all(...this.values) as T[];
      return {
        results: rows,
        success: true,
        meta: makeMeta(0, 0, rows.length),
      };
    }
    const result = stmt.run(...this.values);
    return {
      results: [],
      success: true,
      meta: makeMeta(Number(result.changes), Number(result.lastInsertRowid), 0),
    };
  }
}

class SqliteD1Database implements D1Database {
  private readonly sqlite: DatabaseSync;

  constructor(sqlite: DatabaseSync) {
    this.sqlite = sqlite;
  }

  prepare(query: string): D1PreparedStatement {
    return new SqliteD1PreparedStatement(this.sqlite, query);
  }

  async batch<T = unknown>(
    statements: D1PreparedStatement[]
  ): Promise<D1Result<T>[]> {
    this.sqlite.exec("BEGIN IMMEDIATE;");
    try {
      const results: D1Result<T>[] = [];
      for (const stmt of statements) {
        if (!(stmt instanceof SqliteD1PreparedStatement)) {
          throw new TypeError("Unsupported statement passed to D1 batch");
        }
        results.push(stmt.executeSync<T>());
      }
      this.sqlite.exec("COMMIT;");
      return results;
    } catch (error) {
      this.sqlite.exec("ROLLBACK;");
      throw error;
    }
  }

  async exec(query: string): Promise<D1ExecResult> {
    this.sqlite.exec(query);
    return { count: 1, duration: 0 };
  }

  withSession(_constraintOrBookmark?: string): D1DatabaseSession {
    void _constraintOrBookmark;
    return {
      prepare: (query: string) => this.prepare(query),
      batch: <T = unknown>(statements: D1PreparedStatement[]) =>
        this.batch<T>(statements),
      getBookmark: () => null,
    };
  }

  async dump(): Promise<ArrayBuffer> {
    throw new Error("dump() is not implemented in SqliteD1Database test helper");
  }
}

export interface TestD1Context {
  d1: D1Database;
  sqlite: DatabaseSync;
  close: () => void;
}

export function createTestD1(options?: {
  applyMigrations?: boolean;
}): TestD1Context {
  const sqlite = new DatabaseSync(":memory:");
  // Alinha com o comportamento real do Cloudflare D1: FKs ativas e recursive_triggers desativado.
  sqlite.exec("PRAGMA foreign_keys = ON;");
  sqlite.exec("PRAGMA recursive_triggers = 0;");

  if (options?.applyMigrations !== false) {
    for (const migration of loadMigrations()) {
      applySqlWithBreakpoints(sqlite, migration);
    }
  }

  return {
    d1: new SqliteD1Database(sqlite),
    sqlite,
    close: () => sqlite.close(),
  };
}
