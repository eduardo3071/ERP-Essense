"use server";

import { exigirFinanceiro } from "@/lib/auth";
import { inteiro, parseNumero, texto } from "@/lib/format";
import { checar, executar, type Estado } from "@/lib/estado";

const PAGINAS = ["/financeiro", "/financeiro/contas", "/"];

function somarMes(iso: string, n: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const ultimo = new Date(Date.UTC(a, m - 1 + n + 1, 0)).getUTCDate();
  const r = new Date(Date.UTC(a, m - 1 + n, Math.min(d, ultimo)));
  return r.toISOString().slice(0, 10);
}

export async function salvarMovimento(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const id = texto(f.get("id"));
    const valor = parseNumero(f.get("valor"));
    const descricao = texto(f.get("descricao"));
    const vencimento = texto(f.get("vencimento"));
    if (!descricao || !valor || valor <= 0 || !vencimento) throw new Error("Preencha descrição, valor e vencimento.");
    const pago = f.get("pago") === "on";
    const base = {
      tipo: f.get("tipo") === "receita" ? "receita" : "despesa",
      descricao,
      valor,
      categoria_id: texto(f.get("categoria_id")),
      conta_id: texto(f.get("conta_id")),
      pessoa_id: texto(f.get("pessoa_id")),
      contrato_id: texto(f.get("contrato_id")),
      documento: texto(f.get("documento")),
      observacoes: texto(f.get("observacoes")),
    };
    if (id) {
      checar(await supabase.from("movimentos").update({ ...base, vencimento }).eq("id", id));
      return "Lançamento atualizado.";
    }
    const repetir = Math.min(60, Math.max(1, inteiro(f.get("repetir")) ?? 1));
    const linhas = Array.from({ length: repetir }, (_, k) => ({
      ...base,
      descricao: repetir > 1 ? `${descricao} (${k + 1}/${repetir})` : descricao,
      vencimento: somarMes(vencimento, k),
      ...(pago && k === 0 ? { status: "pago", data_pagamento: texto(f.get("data_pagamento")) ?? vencimento, valor_pago: valor } : {}),
    }));
    checar(await supabase.from("movimentos").insert(linhas));
    return repetir > 1 ? `${repetir} lançamentos mensais criados.` : "Lançamento criado.";
  }, PAGINAS);
}

export async function pagarMovimento(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const dataPag = texto(f.get("data_pagamento"));
    if (!dataPag) throw new Error("Informe a data.");
    const { data: m } = checar(await supabase.from("movimentos").select("valor, status").eq("id", String(f.get("id"))).single());
    if (m!.status !== "aberto") throw new Error("Este lançamento não está em aberto.");
    checar(
      await supabase
        .from("movimentos")
        .update({ status: "pago", data_pagamento: dataPag, valor_pago: parseNumero(f.get("valor_pago")) ?? m!.valor, conta_id: texto(f.get("conta_id")) })
        .eq("id", String(f.get("id"))),
    );
    return "Baixa registrada.";
  }, PAGINAS);
}

export async function estornarMovimento(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const { data: m } = checar(await supabase.from("movimentos").select("cobranca_id, repasse_id").eq("id", String(f.get("id"))).single());
    if (m!.cobranca_id || m!.repasse_id) throw new Error("Este lançamento veio de uma cobrança ou repasse. Estorne pela tela de origem.");
    checar(await supabase.from("movimentos").update({ status: "aberto", data_pagamento: null, valor_pago: null }).eq("id", String(f.get("id"))));
    return "Baixa estornada.";
  }, PAGINAS);
}

export async function excluirMovimento(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const { data: m } = checar(await supabase.from("movimentos").select("cobranca_id, repasse_id, status").eq("id", String(f.get("id"))).single());
    if (m!.cobranca_id || m!.repasse_id) throw new Error("Este lançamento veio de uma cobrança ou repasse. Estorne pela tela de origem.");
    checar(await supabase.from("movimentos").delete().eq("id", String(f.get("id"))));
    return "Lançamento excluído.";
  }, PAGINAS);
}

export async function salvarConta(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const nome = texto(f.get("nome"));
    if (!nome) throw new Error("Informe o nome da conta.");
    const dados = {
      nome,
      tipo: texto(f.get("tipo")) ?? "corrente",
      banco: texto(f.get("banco")),
      agencia: texto(f.get("agencia")),
      conta: texto(f.get("conta")),
      saldo_inicial: parseNumero(f.get("saldo_inicial")) ?? 0,
      data_saldo_inicial: texto(f.get("data_saldo_inicial")) ?? new Date().toISOString().slice(0, 10),
      ativa: f.has("ativa") ? f.getAll("ativa").includes("on") : true,
    };
    const id = texto(f.get("id"));
    checar(id ? await supabase.from("contas_bancarias").update(dados).eq("id", id) : await supabase.from("contas_bancarias").insert(dados));
    return "Conta salva.";
  }, PAGINAS);
}

export async function transferir(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const de = texto(f.get("de")),
      para = texto(f.get("para"));
    const valor = parseNumero(f.get("valor"));
    const dia = texto(f.get("data")) ?? new Date().toISOString().slice(0, 10);
    if (!de || !para || de === para) throw new Error("Escolha duas contas diferentes.");
    if (!valor || valor <= 0) throw new Error("Informe o valor.");
    const { data: cat } = await supabase.from("categorias").select("id").eq("nome", "Transferência entre contas").maybeSingle();
    const base = { valor, valor_pago: valor, vencimento: dia, data_pagamento: dia, status: "pago", categoria_id: cat?.id ?? null, descricao: "Transferência entre contas" };
    checar(await supabase.from("movimentos").insert([{ ...base, tipo: "despesa", conta_id: de }, { ...base, tipo: "receita", conta_id: para }]));
    return "Transferência registrada.";
  }, PAGINAS);
}

export async function salvarCategoria(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const nome = texto(f.get("nome"));
    if (!nome) throw new Error("Informe o nome.");
    checar(await supabase.from("categorias").insert({ nome, tipo: f.get("tipo") === "receita" ? "receita" : "despesa", grupo: texto(f.get("grupo")) }));
    return "Categoria criada.";
  }, ["/financeiro/categorias"]);
}

export async function excluirCategoria(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    checar(await supabase.from("categorias").delete().eq("id", String(f.get("id"))).eq("sistema", false));
    return "Categoria excluída.";
  }, ["/financeiro/categorias"]);
}
