import type { z } from "zod";
import type { ActionResult } from "@/app/(club)/actions";
import { getActionErrorMessage } from "@/lib/presentation";
import {
  getRuntimeContext,
  requireServerCardholder,
  type RuntimeContext,
} from "@/lib/runtime";

/** Valida, confere a sessao e devolve o erro ja escrito para a pessoa. */
export async function asMember<Schema extends z.ZodType, Data = undefined>(
  schema: Schema,
  rawInput: unknown,
  fallback: string,
  run: (
    input: z.output<Schema>,
    context: {
      runtime: RuntimeContext;
      user: Awaited<ReturnType<typeof requireServerCardholder>>["user"];
    }
  ) => Promise<ActionResult<Data> | void>
): Promise<ActionResult<Data>> {
  const parsed = schema.safeParse(rawInput);
  if (!parsed.success) {
    return { ok: false, error: fallback };
  }
  try {
    const runtime = await getRuntimeContext();
    const { user } = await requireServerCardholder({ runtime });
    return (await run(parsed.data, { runtime, user })) ?? { ok: true };
  } catch (error) {
    return { ok: false, error: getActionErrorMessage(error, fallback) };
  }
}
