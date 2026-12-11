"use server";

import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { inteiro, parseNumero, texto } from "@/lib/format";
import { checar, executar, traduzirErro, type Estado } from "@/lib/estado";

export async function salvarImovel(_: Estado, f: FormData): Promise<Estado> {
  const id = texto(f.get("id"));
  let novoId: string | null = null;
  const r = await executar(async () => {
    const { supabase } = await getSessao();
    const endereco = texto(f.get("endereco"));
    if (!endereco) throw new Error("Informe o endereço.");
    const dados = {
      tipo: texto(f.get("tipo")) ?? "Apartamento",
      finalidade: texto(f.get("finalidade")) ?? "residencial",
      status: texto(f.get("status")) ?? "disponivel",
      cep: texto(f.get("cep")),
      endereco,
      numero: texto(f.get("numero")),
      complemento: texto(f.get("complemento")),
      bairro: texto(f.get("bairro")),
      cidade: texto(f.get("cidade")),
      uf: texto(f.get("uf")),
      condominio_nome: texto(f.get("condominio_nome")),
      matricula: texto(f.get("matricula")),
      inscricao_iptu: texto(f.get("inscricao_iptu")),
      area_m2: parseNumero(f.get("area_m2")),
      quartos: inteiro(f.get("quartos")),
      vagas: inteiro(f.get("vagas")),
      valor_aluguel: parseNumero(f.get("valor_aluguel")),
      valor_venda: parseNumero(f.get("valor_venda")),
      valor_condominio: parseNumero(f.get("valor_condominio")),
      valor_iptu_mensal: parseNumero(f.get("valor_iptu_mensal")),
      taxa_administracao: parseNumero(f.get("taxa_administracao")),
      observacoes: texto(f.get("observacoes")),
    };
    if (id) {
      checar(await supabase.from("imoveis").update(dados).eq("id", id));
      return "Imóvel atualizado.";
    }
    const { data } = checar(await supabase.from("imoveis").insert(dados).select("id").single());
    novoId = data!.id;
    const dono = texto(f.get("proprietario_id"));
    if (dono) checar(await supabase.from("imovel_proprietarios").insert({ imovel_id: novoId, pessoa_id: dono, percentual: 100 }));
  }, ["/imoveis", `/imoveis/${id}`]);
  if (novoId) redirect(`/imoveis/${novoId}`);
  return r;
}

export async function excluirImovel(f: FormData) {
  const { supabase } = await getSessao();
  const { error } = await supabase.from("imoveis").delete().eq("id", String(f.get("id")));
  if (error) redirect(`/imoveis/${f.get("id")}?erro=${encodeURIComponent(traduzirErro(error))}`);
  redirect("/imoveis");
}

export async function salvarProprietario(_: Estado, f: FormData): Promise<Estado> {
  const imovel = String(f.get("imovel_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    const pct = parseNumero(f.get("percentual"));
    if (!pct || pct <= 0 || pct > 100) throw new Error("Percentual deve estar entre 0 e 100.");
    const pessoa = texto(f.get("pessoa_id"));
    if (!pessoa) throw new Error("Escolha o proprietário.");
    const { data: atuais } = await supabase.from("imovel_proprietarios").select("pessoa_id, percentual").eq("imovel_id", imovel);
    const outros = (atuais ?? []).filter((a) => a.pessoa_id !== pessoa).reduce((s, a) => s + Number(a.percentual), 0);
    if (outros + pct > 100.0001) throw new Error(`A soma das partes passaria de 100% (os demais já têm ${outros}%).`);
    checar(await supabase.from("imovel_proprietarios").upsert({ imovel_id: imovel, pessoa_id: pessoa, percentual: pct }, { onConflict: "imovel_id,pessoa_id" }));
    // Garante o papel de proprietário no cadastro da pessoa.
    const { data: p } = await supabase.from("pessoas").select("papeis").eq("id", pessoa).single();
    if (p && !p.papeis.includes("proprietario")) await supabase.from("pessoas").update({ papeis: [...p.papeis, "proprietario"] }).eq("id", pessoa);
    return "Proprietário salvo.";
  }, [`/imoveis/${imovel}`]);
}

export async function removerProprietario(_: Estado, f: FormData): Promise<Estado> {
  const imovel = String(f.get("imovel_id"));
  return executar(async () => {
    const { supabase } = await getSessao();
    checar(await supabase.from("imovel_proprietarios").delete().eq("id", String(f.get("id"))));
    return "Proprietário removido.";
  }, [`/imoveis/${imovel}`]);
}
