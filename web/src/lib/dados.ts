import "server-only";
import { cache } from "react";
import { getSessao } from "@/lib/auth";
import type { Categoria, ContaBancaria, Papel, Pessoa } from "@/lib/types";

/** Pessoas para selects (opcionalmente só de um papel). */
export const getPessoas = cache(async (papel?: Papel) => {
  const { supabase } = await getSessao();
  let q = supabase.from("pessoas").select("id, nome, cpf_cnpj, papeis").eq("ativo", true).order("nome").limit(2000);
  if (papel) q = q.contains("papeis", [papel]);
  const { data } = await q;
  return (data ?? []) as Pick<Pessoa, "id" | "nome" | "cpf_cnpj" | "papeis">[];
});

export const getImoveisSelect = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase.from("imoveis").select("id, codigo, endereco, numero, complemento, bairro, status, valor_aluguel").neq("status", "inativo").order("codigo").limit(2000);
  return data ?? [];
});

export const getContratosAtivos = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase
    .from("contratos")
    .select("id, codigo, imovel_id, imovel:imoveis(codigo, endereco, numero), inquilino:pessoas(nome)")
    .in("status", ["ativo", "em_elaboracao"])
    .order("codigo");
  return (data ?? []) as unknown as {
    id: string;
    codigo: string;
    imovel_id: string;
    imovel: { codigo: string; endereco: string; numero: string | null } | null;
    inquilino: { nome: string } | null;
  }[];
});

export const getContas = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase.from("contas_bancarias").select("*").eq("ativa", true).order("nome");
  return (data ?? []) as ContaBancaria[];
});

export const getCategorias = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase.from("categorias").select("*").order("tipo").order("nome");
  return (data ?? []) as Categoria[];
});

export const getConfig = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase.from("configuracoes").select("chave, valor");
  return Object.fromEntries((data ?? []).map((c) => [c.chave, c.valor])) as Record<string, string | null>;
});
