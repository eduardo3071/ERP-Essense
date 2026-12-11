"use server";

import { exigirFinanceiro } from "@/lib/auth";
import { api } from "@/lib/api";
import { moeda, texto } from "@/lib/format";
import { executar, type Estado } from "@/lib/estado";

const PAGINAS = ["/repasses", "/", "/financeiro", "/cobrancas"];

export async function gerarRepasses(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    await exigirFinanceiro();
    const r = await api<{ mensagem: string; total?: string }>("/repasses/gerar", { corpo: { competencia: texto(f.get("competencia")) } });
    return r.total && Number(r.total) > 0 ? `${r.mensagem} Total líquido: ${moeda(r.total)}.` : r.mensagem;
  }, PAGINAS);
}

export async function pagarRepasse(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("id"));
  return executar(async () => {
    await exigirFinanceiro();
    await api(`/repasses/${id}/pagar`, {
      corpo: { data_pagamento: String(f.get("data_pagamento")), conta_id: texto(f.get("conta_id")), observacoes: texto(f.get("observacoes")) },
    });
    return "Repasse pago.";
  }, [...PAGINAS, `/repasses/${id}`]);
}

export async function pagarVarios(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    await exigirFinanceiro();
    const ids = f.getAll("ids").map(String);
    if (!ids.length) throw new Error("Marque ao menos um repasse.");
    const erros: string[] = [];
    for (const id of ids) {
      try {
        await api(`/repasses/${id}/pagar`, { corpo: { data_pagamento: String(f.get("data_pagamento")), conta_id: texto(f.get("conta_id")) } });
      } catch (e) {
        erros.push(e instanceof Error ? e.message : String(e));
      }
    }
    if (erros.length) throw new Error(`${ids.length - erros.length} pago(s); ${erros.length} com erro: ${erros[0]}`);
    return `${ids.length} repasse(s) pago(s).`;
  }, PAGINAS);
}

export async function cancelarRepasse(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("id"));
  return executar(async () => {
    await exigirFinanceiro();
    await api(`/repasses/${id}/cancelar`, { metodo: "POST" });
    return "Repasse cancelado. A cobrança pode gerar o repasse de novo.";
  }, [...PAGINAS, `/repasses/${id}`]);
}
