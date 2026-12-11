"use server";

import { redirect } from "next/navigation";
import { exigirFinanceiro, getSessao } from "@/lib/auth";
import { api } from "@/lib/api";
import { inteiro, moeda, parseNumero, percentual, texto } from "@/lib/format";
import { checar, executar, type Estado } from "@/lib/estado";

function somarMeses(iso: string, meses: number) {
  const [a, m, d] = iso.split("-").map(Number);
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  alvo.setUTCDate(alvo.getUTCDate() - 1); // termina na véspera do "aniversário"
  return alvo.toISOString().slice(0, 10);
}

async function garantirPapel(supabase: Awaited<ReturnType<typeof getSessao>>["supabase"], pessoaId: string, papel: string) {
  const { data } = await supabase.from("pessoas").select("papeis").eq("id", pessoaId).single();
  if (data && !data.papeis.includes(papel)) await supabase.from("pessoas").update({ papeis: [...data.papeis, papel] }).eq("id", pessoaId);
}

export async function salvarContrato(_: Estado, f: FormData): Promise<Estado> {
  const id = texto(f.get("id"));
  let novoId: string | null = null;
  const r = await executar(async () => {
    const { supabase } = await getSessao();
    const inicio = texto(f.get("data_inicio"));
    const valor = parseNumero(f.get("valor_aluguel"));
    const imovel = texto(f.get("imovel_id"));
    const inquilino = texto(f.get("inquilino_id"));
    if (!imovel || !inquilino) throw new Error("Escolha o imóvel e o inquilino.");
    if (!inicio) throw new Error("Informe a data de início.");
    if (!valor || valor <= 0) throw new Error("Informe o valor do aluguel.");
    const prazo = inteiro(f.get("prazo_meses")) ?? 30;
    const dados = {
      imovel_id: imovel,
      inquilino_id: inquilino,
      status: texto(f.get("status")) ?? "ativo",
      finalidade: texto(f.get("finalidade")) ?? "residencial",
      data_inicio: inicio,
      prazo_meses: prazo,
      data_fim: texto(f.get("data_fim")) ?? somarMeses(inicio, prazo),
      valor_aluguel: valor,
      dia_vencimento: Math.min(31, Math.max(1, inteiro(f.get("dia_vencimento")) ?? 10)),
      dia_repasse: inteiro(f.get("dia_repasse")),
      repasse_garantido: f.get("repasse_garantido") === "on",
      indice_reajuste: texto(f.get("indice_reajuste")) ?? "IGPM",
      ultimo_reajuste: texto(f.get("ultimo_reajuste")),
      taxa_administracao: parseNumero(f.get("taxa_administracao")) ?? 10,
      taxa_intermediacao: parseNumero(f.get("taxa_intermediacao")) ?? 0,
      multa_atraso: parseNumero(f.get("multa_atraso")) ?? 10,
      juros_mes: parseNumero(f.get("juros_mes")) ?? 1,
      desconto_pontualidade: parseNumero(f.get("desconto_pontualidade")) ?? 0,
      cobrar_condominio: f.get("cobrar_condominio") === "on",
      cobrar_iptu: f.get("cobrar_iptu") === "on",
      valor_seguro_incendio: parseNumero(f.get("valor_seguro_incendio")) ?? 0,
      garantia: texto(f.get("garantia")) ?? "fiador",
      valor_garantia: parseNumero(f.get("valor_garantia")),
      detalhes_garantia: texto(f.get("detalhes_garantia")),
      observacoes: texto(f.get("observacoes")),
    };
    if (id) {
      checar(await supabase.from("contratos").update(dados).eq("id", id));
    } else {
      const { data } = checar(await supabase.from("contratos").insert(dados).select("id").single());
      novoId = data!.id;
      const fiadores = f.getAll("fiadores").map(String).filter(Boolean);
      if (fiadores.length) {
        checar(await supabase.from("contrato_fiadores").insert(fiadores.map((p) => ({ contrato_id: novoId, pessoa_id: p }))));
        for (const p of fiadores) await garantirPapel(supabase, p, "fiador");
      }
    }
    await garantirPapel(supabase, inquilino, "inquilino");
    if (dados.status === "ativo") await supabase.from("imoveis").update({ status: "locado" }).eq("id", imovel);
    return "Contrato salvo.";
  }, ["/contratos", `/contratos/${id}`]);
  if (novoId) redirect(`/contratos/${novoId}`);
  return r;
}

export async function adicionarFiador(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    const pessoa = texto(f.get("pessoa_id"));
    if (!pessoa) throw new Error("Escolha o fiador.");
    checar(await supabase.from("contrato_fiadores").insert({ contrato_id: contrato, pessoa_id: pessoa }));
    await garantirPapel(supabase, pessoa, "fiador");
    return "Fiador adicionado.";
  }, [`/contratos/${contrato}`]);
}

export async function removerFiador(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    checar(await supabase.from("contrato_fiadores").delete().eq("id", String(f.get("id"))));
    return "Fiador removido.";
  }, [`/contratos/${contrato}`]);
}

export async function salvarLancamento(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    const valor = parseNumero(f.get("valor"));
    const descricao = texto(f.get("descricao"));
    const mes = texto(f.get("competencia"));
    if (!descricao || !valor || valor <= 0 || !mes) throw new Error("Preencha descrição, valor e mês.");
    const parcelas = Math.min(60, Math.max(1, inteiro(f.get("parcelas")) ?? 1));
    const destino = f.get("destino") === "proprietario" ? "proprietario" : "inquilino";
    // Em centavos: a sobra da divisão vai para a primeira parcela.
    const totalCent = Math.round(valor * 100);
    const baseCent = Math.floor(totalCent / parcelas);
    const restoCent = totalCent - baseCent * parcelas;
    const linhas = Array.from({ length: parcelas }, (_, k) => {
      const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + k, 1);
      return {
        contrato_id: contrato,
        competencia: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`,
        descricao,
        valor: (baseCent + (k === 0 ? restoCent : 0)) / 100,
        destino,
        natureza: f.get("natureza") === "credito" ? "credito" : "debito",
        repassar: destino === "inquilino" ? f.get("repassar") === "on" : false,
        parcela: parcelas > 1 ? `${k + 1}/${parcelas}` : null,
      };
    });
    checar(await supabase.from("lancamentos").insert(linhas));
    return parcelas > 1 ? `${parcelas} parcelas lançadas.` : "Lançamento registrado.";
  }, [`/contratos/${contrato}`]);
}

export async function excluirLancamento(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    const { data } = await supabase.from("lancamentos").select("cobranca_id, repasse_id").eq("id", String(f.get("id"))).single();
    if (data?.cobranca_id || data?.repasse_id) throw new Error("Este lançamento já entrou numa cobrança ou repasse. Cancele-os antes.");
    checar(await supabase.from("lancamentos").delete().eq("id", String(f.get("id"))));
    return "Lançamento excluído.";
  }, [`/contratos/${contrato}`]);
}

export async function encerrarContrato(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    const dataEnc = texto(f.get("data_encerramento"));
    if (!dataEnc) throw new Error("Informe a data de encerramento.");
    const { data: c } = checar(await supabase.from("contratos").select("imovel_id").eq("id", contrato).single());
    checar(
      await supabase
        .from("contratos")
        .update({ status: f.get("tipo") === "rescindido" ? "rescindido" : "encerrado", data_encerramento: dataEnc, motivo_encerramento: texto(f.get("motivo")) })
        .eq("id", contrato),
    );
    const multa = parseNumero(f.get("multa_rescisoria"));
    if (multa && multa > 0) {
      checar(
        await supabase.from("lancamentos").insert({
          contrato_id: contrato,
          competencia: `${dataEnc.slice(0, 7)}-01`,
          descricao: "Multa rescisória",
          valor: multa,
          destino: "inquilino",
          natureza: "debito",
          repassar: true,
        }),
      );
    }
    await supabase.from("imoveis").update({ status: "disponivel" }).eq("id", c!.imovel_id);
    return "Contrato encerrado. O imóvel voltou a ficar disponível.";
  }, [`/contratos/${contrato}`, "/contratos"]);
}

export async function reativarContrato(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    const { data: c } = checar(await supabase.from("contratos").update({ status: "ativo", data_encerramento: null, motivo_encerramento: null }).eq("id", contrato).select("imovel_id").single());
    await supabase.from("imoveis").update({ status: "locado" }).eq("id", c!.imovel_id);
    return "Contrato reativado.";
  }, [`/contratos/${contrato}`, "/contratos"]);
}

export async function gerarCobrancaContrato(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    await exigirFinanceiro();
    const r = await api<{ mensagem: string }>("/cobrancas/gerar", { corpo: { competencia: String(f.get("competencia")), contrato_id: contrato } });
    return r.mensagem;
  }, [`/contratos/${contrato}`, "/cobrancas"]);
}

export async function aplicarReajuste(_: Estado, f: FormData): Promise<Estado> {
  const contrato = String(f.get("contrato_id"));
  return executar(async () => {
    await exigirFinanceiro();
    const pct = parseNumero(f.get("percentual"));
    const r = await api<{ percentual: string; valor_anterior: string; valor_novo: string }>("/reajustes/aplicar", {
      corpo: { contrato_id: contrato, percentual: pct, data_reajuste: texto(f.get("data_reajuste")) },
    });
    return `Reajuste de ${percentual(r.percentual)} aplicado: ${moeda(r.valor_anterior)} → ${moeda(r.valor_novo)}.`;
  }, [`/contratos/${contrato}`, "/reajustes", "/contratos"]);
}
