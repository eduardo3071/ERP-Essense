"use server";

import { exigirFinanceiro, getSessao } from "@/lib/auth";
import { api } from "@/lib/api";
import { moeda, parseNumero, texto } from "@/lib/format";
import { checar, executar, traduzirErro, type Estado } from "@/lib/estado";

const PAGINAS = ["/cobrancas", "/", "/financeiro", "/repasses"];

export async function gerarCobrancas(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    await exigirFinanceiro();
    const r = await api<{ mensagem: string; total?: string }>("/cobrancas/gerar", { corpo: { competencia: String(f.get("competencia")) } });
    return r.total && Number(r.total) > 0 ? `${r.mensagem} Total: ${moeda(r.total)}.` : r.mensagem;
  }, PAGINAS);
}

export type Calculo = { dias_atraso: number; valor: string; multa: string; juros: string; desconto: string; total: string };

export async function calcularBaixa(id: string, dataPagamento: string): Promise<{ calculo?: Calculo; erro?: string }> {
  try {
    return { calculo: await api<Calculo>(`/cobrancas/${id}/calculo?data=${encodeURIComponent(dataPagamento)}`) };
  } catch (e) {
    return { erro: traduzirErro(e) };
  }
}

export async function baixarCobranca(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("id"));
  return executar(async () => {
    await exigirFinanceiro();
    const r = await api<{ valor_pago: string }>(`/cobrancas/${id}/baixar`, {
      corpo: {
        data_pagamento: String(f.get("data_pagamento")),
        valor_pago: parseNumero(f.get("valor_pago")),
        conta_id: texto(f.get("conta_id")),
        forma_pagamento: texto(f.get("forma_pagamento")),
        observacoes: texto(f.get("observacoes")),
      },
    });
    return `Pagamento de ${moeda(r.valor_pago)} registrado.`;
  }, [...PAGINAS, `/cobrancas/${id}`]);
}

export async function estornarCobranca(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("id"));
  return executar(async () => {
    await exigirFinanceiro();
    await api(`/cobrancas/${id}/estornar`, { metodo: "POST" });
    return "Baixa estornada: a cobrança voltou a ficar em aberto.";
  }, [...PAGINAS, `/cobrancas/${id}`]);
}

export async function cancelarCobranca(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("id"));
  return executar(async () => {
    await exigirFinanceiro();
    await api(`/cobrancas/${id}/cancelar`, { metodo: "POST" });
    return "Cobrança cancelada. Os lançamentos avulsos voltaram para a próxima cobrança.";
  }, [...PAGINAS, `/cobrancas/${id}`]);
}

/** Ajusta itens de uma cobrança em aberto (ex.: incluir uma taxa antes de enviar). */
export async function adicionarItem(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("cobranca_id"));
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const valor = parseNumero(f.get("valor"));
    const descricao = texto(f.get("descricao"));
    if (!valor || !descricao) throw new Error("Informe descrição e valor.");
    const { data: cob } = checar(await supabase.from("cobrancas").select("status, valor").eq("id", id).single());
    if (cob!.status !== "aberta") throw new Error("Só é possível alterar cobranças em aberto.");
    const sinal = f.get("natureza") === "credito" ? -1 : 1;
    checar(
      await supabase.from("cobranca_itens").insert({
        cobranca_id: id,
        tipo: sinal < 0 ? "desconto" : "outros",
        descricao,
        valor: sinal * valor,
        repassar: f.get("repassar") === "on",
      }),
    );
    checar(await supabase.from("cobrancas").update({ valor: Math.round((Number(cob!.valor) + sinal * valor) * 100) / 100 }).eq("id", id));
    return "Item incluído.";
  }, [`/cobrancas/${id}`, "/cobrancas"]);
}

export async function removerItem(_: Estado, f: FormData): Promise<Estado> {
  const id = String(f.get("cobranca_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    await exigirFinanceiro();
    const { data: cob } = checar(await supabase.from("cobrancas").select("status, valor").eq("id", id).single());
    if (cob!.status !== "aberta") throw new Error("Só é possível alterar cobranças em aberto.");
    const { data: item } = checar(await supabase.from("cobranca_itens").select("valor, tipo, lancamento_id").eq("id", String(f.get("item_id"))).single());
    if (item!.tipo === "aluguel") throw new Error("O aluguel não pode ser removido. Cancele a cobrança e gere de novo, se precisar.");
    if (item!.lancamento_id) await supabase.from("lancamentos").update({ cobranca_id: null }).eq("id", item!.lancamento_id);
    checar(await supabase.from("cobranca_itens").delete().eq("id", String(f.get("item_id"))));
    checar(await supabase.from("cobrancas").update({ valor: Math.round((Number(cob!.valor) - Number(item!.valor)) * 100) / 100 }).eq("id", id));
    return "Item removido.";
  }, [`/cobrancas/${id}`, "/cobrancas"]);
}
