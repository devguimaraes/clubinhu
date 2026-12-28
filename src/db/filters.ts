import { sql } from "drizzle-orm";

/** Condicao para SQL escrito a mao. `column` e o id da pessoa, nunca texto dela. */
export const notSuspended = (column: string) =>
  sql.raw(
    `NOT EXISTS (SELECT 1 FROM suspensions s WHERE s.user_id = ${column} AND s.active = 1)`
  );
