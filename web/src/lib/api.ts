import "server-only";
import { getSessao } from "@/lib/auth";

/** Endereço da API em Python (FastAPI). */
export const API_URL = (process.env.ERP_API_URL || "http://localhost:8000").replace(/\/$/, "");

export class ErroApi extends Error {}

/**
 * Chama a API do ERP com o login do usuário (token do Supabase), para que as
 * regras de acesso do banco valham também nos cálculos feitos em Python.
 */
export async function api<T = unknown>(caminho: string, opcoes: { metodo?: "GET" | "POST"; corpo?: unknown } = {}): Promise<T> {
  const { supabase } = await getSessao();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) throw new ErroApi("Sessão expirada. Entre novamente.");

  let r: Response;
  try {
    r = await fetch(`${API_URL}${caminho}`, {
      method: opcoes.metodo ?? (opcoes.corpo ? "POST" : "GET"),
      headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ErroApi(`A API do ERP não respondeu em ${API_URL}. Verifique se o serviço em Python está rodando.`);
  }
  if (!r.ok) {
    let msg = `Erro ${r.status} na API do ERP.`;
    try {
      const j = await r.json();
      if (typeof j.detail === "string") msg = j.detail;
      else if (Array.isArray(j.detail)) msg = j.detail.map((d: { msg: string }) => d.msg).join("; ");
    } catch {}
    throw new ErroApi(msg);
  }
  return (await r.json()) as T;
}

/** Versão que não lança erro: devolve { dados } ou { erro } (para páginas). */
export async function apiSegura<T>(caminho: string): Promise<{ dados?: T; erro?: string }> {
  try {
    return { dados: await api<T>(caminho) };
  } catch (e) {
    return { erro: e instanceof Error ? e.message : "Falha ao consultar a API." };
  }
}
