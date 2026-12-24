#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateInvitationCode(length = 12) {
  const bytes = randomBytes(length);
  let code = "";
  for (let i = 0; i < length; i += 1) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

function escapeSql(value) {
  return String(value).replaceAll("'", "''");
}

function parseArgs(argv) {
  const command = argv[0];
  const flags = {
    remote: false,
    email: null,
    days: 7,
    maxUses: 1,
    note: "Bootstrap inicial",
    verifyEmail: false,
  };

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--remote") {
      flags.remote = true;
    } else if (arg === "--local") {
      flags.remote = false;
    } else if (arg === "--verify-email") {
      flags.verifyEmail = true;
    } else if (arg === "--email" && argv[i + 1]) {
      flags.email = argv[++i].trim().toLowerCase();
    } else if (arg === "--days" && argv[i + 1]) {
      flags.days = Number.parseInt(argv[++i], 10);
    } else if (arg === "--max-uses" && argv[i + 1]) {
      flags.maxUses = Number.parseInt(argv[++i], 10);
    } else if (arg === "--note" && argv[i + 1]) {
      flags.note = argv[++i].trim();
    }
  }

  return { command, flags };
}

function runWranglerSql(sql, remote) {
  const targetFlag = remote ? "--remote" : "--local";
  const output = execFileSync(
    "pnpm",
    [
      "exec",
      "wrangler",
      "d1",
      "execute",
      "clubinhu-db",
      targetFlag,
      "--json",
      "--command",
      sql,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }
  );
  return JSON.parse(output);
}

function printUsage() {
  console.error(
    [
      "Uso:",
      "  pnpm admin:invite [-- --local|--remote --days 7 --max-uses 1 --note 'Texto']",
      "  pnpm admin:promote -- --email voce@dominio.com [--local|--remote] [--verify-email]",
    ].join("\n")
  );
  process.exit(1);
}

function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));

  if (command === "invite") {
    if (!Number.isInteger(flags.days) || flags.days < 1 || flags.days > 365) {
      throw new Error("--days deve ser um inteiro entre 1 e 365.");
    }
    if (
      !Number.isInteger(flags.maxUses) ||
      flags.maxUses < 1 ||
      flags.maxUses > 100
    ) {
      throw new Error("--max-uses deve ser um inteiro entre 1 e 100.");
    }

    const id = randomUUID();
    const code = generateInvitationCode(12);
    const nowMs = Date.now();
    const expiresAtMs = nowMs + flags.days * 24 * 60 * 60 * 1000;
    const noteSql = flags.note ? `'${escapeSql(flags.note.slice(0, 200))}'` : "NULL";

    const sql = `
      INSERT INTO invitations (
        id, code, created_by_admin_id, note, max_uses, uses_count, expires_at, revoked_at, created_at
      ) VALUES (
        '${escapeSql(id)}',
        '${escapeSql(code)}',
        NULL,
        ${noteSql},
        ${flags.maxUses},
        0,
        ${expiresAtMs},
        NULL,
        ${nowMs}
      );
    `.trim();

    runWranglerSql(sql, flags.remote);

    const origin = flags.remote
      ? "https://clubinhu.devgmrs.workers.dev"
      : "http://127.0.0.1:8787";
    console.log(
      JSON.stringify(
        {
          target: flags.remote ? "remote" : "local",
          invitationId: id,
          code,
          url: `${origin}/convite/${code}`,
          maxUses: flags.maxUses,
          expiresAt: new Date(expiresAtMs).toISOString(),
        },
        null,
        2
      )
    );
    return;
  }

  if (command === "promote") {
    if (!flags.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(flags.email)) {
      throw new Error("Informe um --email válido.");
    }
    if (flags.verifyEmail && flags.remote) {
      throw new Error(
        "--verify-email só é permitido em --local para testes sem provedor de e-mail."
      );
    }

    const nowMs = Date.now();
    const emailSql = escapeSql(flags.email);
    const extraVerifySql = flags.verifyEmail ? ", email_verified = 1" : "";

    const result = runWranglerSql(
      `UPDATE users SET role = 'admin', updated_at = ${nowMs}${extraVerifySql} WHERE lower(email) = '${emailSql}' RETURNING id, email, role, email_verified;`,
      flags.remote
    );

    const rows = result?.[0]?.results ?? [];
    if (rows.length !== 1) {
      throw new Error(
        `Nenhum usuário encontrado com o e-mail ${flags.email} no D1 ${flags.remote ? "remoto" : "local"}.`
      );
    }

    console.log(
      JSON.stringify(
        {
          target: flags.remote ? "remote" : "local",
          promoted: rows[0],
        },
        null,
        2
      )
    );
    return;
  }

  printUsage();
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
