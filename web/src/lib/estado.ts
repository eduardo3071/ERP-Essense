import { revalidatePath } from "next/cache";

/** Resultado de uma Server Action mostrado no formulário. */
export type Estado = { ok?: string; erro?: string };

/**
 * Executa uma ação e transforma qualquer erro em mensagem para a tela.
 * Os caminhos informados são atualizados (revalidados) quando dá certo.
 */
export async function executar(fn: () => Promise<string | void>, caminhos: string[] = []): Promise<Estado> {
  try {
    const ok = (await fn()) || "Salvo.";
    for (const c of caminhos) revalidatePath(c);
    return { ok };
  } catch (e) {
    return { erro: traduzirErro(e) };
  }
}

export function traduzirErro(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  if (/row-level security|permission denied/i.test(msg)) return "Você não tem permissão para esta operação.";
  if (/violates foreign key|still referenced/i.test(msg)) return "Este registro está em uso (contratos, cobranças ou repasses) e não pode ser excluído.";
  if (/duplicate key/i.test(msg)) return "Já existe um registro com estes dados.";
  return msg;
}

/** Lança o erro do Supabase, se houver. */
export function checar<T extends { error: { message: string } | null }>(r: T): T {
  if (r.error) throw new Error(r.error.message);
  return r;
}
