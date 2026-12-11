"use server";

import { getSessao } from "@/lib/auth";
import { parseNumero, texto } from "@/lib/format";
import { checar, executar, type Estado } from "@/lib/estado";

export async function salvarChamado(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await getSessao();
    const id = texto(f.get("id"));
    const titulo = texto(f.get("titulo"));
    const imovel = texto(f.get("imovel_id"));
    if (!titulo || !imovel) throw new Error("Informe o imóvel e o título.");
    let contrato = texto(f.get("contrato_id"));
    if (!contrato && !id) {
      // Liga automaticamente ao contrato ativo do imóvel.
      const { data } = await supabase.from("contratos").select("id").eq("imovel_id", imovel).eq("status", "ativo").limit(1).maybeSingle();
      contrato = data?.id ?? null;
    }
    const dados = {
      imovel_id: imovel,
      contrato_id: contrato,
      titulo,
      descricao: texto(f.get("descricao")),
      prioridade: texto(f.get("prioridade")) ?? "media",
      status: texto(f.get("status")) ?? "aberto",
      fornecedor_id: texto(f.get("fornecedor_id")),
      custo: parseNumero(f.get("custo")),
      responsavel_custo: texto(f.get("responsavel_custo")) ?? "proprietario",
      data_abertura: texto(f.get("data_abertura")) ?? undefined,
      data_conclusao: texto(f.get("data_conclusao")),
    };
    checar(id ? await supabase.from("chamados").update(dados).eq("id", id) : await supabase.from("chamados").insert(dados));
    return "Chamado salvo.";
  }, ["/manutencoes"]);
}

/**
 * Lança o custo de uma manutenção concluída:
 *  - proprietário: débito no próximo repasse;
 *  - inquilino: cobrado na próxima fatura (e repassado ao proprietário se ele pagou);
 *  - imobiliária: conta a pagar no financeiro.
 */
export async function lancarCusto(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await getSessao();
    const id = String(f.get("id"));
    const { data: c } = checar(await supabase.from("chamados").select("*").eq("id", id).single());
    if (c!.lancado) throw new Error("O custo deste chamado já foi lançado.");
    if (!c!.custo || Number(c!.custo) <= 0) throw new Error("Informe o custo no chamado antes de lançar.");
    const mes = new Date().toISOString().slice(0, 7) + "-01";
    const descricao = `Manutenção #${c!.numero}: ${c!.titulo}`;
    if (c!.responsavel_custo === "imobiliaria") {
      const { data: cat } = await supabase.from("categorias").select("id").eq("nome", "Manutenção de imóveis").maybeSingle();
      checar(
        await supabase.from("movimentos").insert({
          tipo: "despesa",
          descricao,
          valor: c!.custo,
          vencimento: new Date().toISOString().slice(0, 10),
          categoria_id: cat?.id ?? null,
          pessoa_id: c!.fornecedor_id,
          contrato_id: c!.contrato_id,
        }),
      );
    } else {
      if (!c!.contrato_id) throw new Error("O chamado não está ligado a um contrato. Edite e escolha o contrato, ou lance como custo da imobiliária.");
      checar(
        await supabase.from("lancamentos").insert({
          contrato_id: c!.contrato_id,
          competencia: mes,
          descricao,
          valor: c!.custo,
          destino: c!.responsavel_custo,
          natureza: "debito",
          repassar: c!.responsavel_custo === "inquilino" && f.get("repassar") === "on",
        }),
      );
    }
    checar(await supabase.from("chamados").update({ lancado: true }).eq("id", id));
    return "Custo lançado.";
  }, ["/manutencoes", "/financeiro"]);
}
