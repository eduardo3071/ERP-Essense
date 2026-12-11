"use server";

import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { soDigitos, texto } from "@/lib/format";
import { checar, executar, traduzirErro, type Estado } from "@/lib/estado";

const PAPEIS = ["proprietario", "inquilino", "fiador", "fornecedor"];

function dadosPessoa(f: FormData) {
  const nome = texto(f.get("nome"));
  if (!nome) throw new Error("Informe o nome.");
  const doc = soDigitos(texto(f.get("cpf_cnpj")));
  if (doc && doc.length !== 11 && doc.length !== 14) throw new Error("CPF deve ter 11 dígitos e CNPJ 14.");
  return {
    tipo_pessoa: f.get("tipo_pessoa") === "PJ" ? "PJ" : "PF",
    nome,
    cpf_cnpj: doc || null,
    rg_ie: texto(f.get("rg_ie")),
    email: texto(f.get("email")),
    telefone: texto(f.get("telefone")),
    celular: texto(f.get("celular")),
    data_nascimento: texto(f.get("data_nascimento")),
    profissao: texto(f.get("profissao")),
    estado_civil: texto(f.get("estado_civil")),
    nacionalidade: texto(f.get("nacionalidade")),
    papeis: f.getAll("papeis").map(String).filter((p) => PAPEIS.includes(p)),
    cep: texto(f.get("cep")),
    endereco: texto(f.get("endereco")),
    numero: texto(f.get("numero")),
    complemento: texto(f.get("complemento")),
    bairro: texto(f.get("bairro")),
    cidade: texto(f.get("cidade")),
    uf: texto(f.get("uf")),
    banco: texto(f.get("banco")),
    agencia: texto(f.get("agencia")),
    conta: texto(f.get("conta")),
    tipo_conta: texto(f.get("tipo_conta")),
    chave_pix: texto(f.get("chave_pix")),
    favorecido: texto(f.get("favorecido")),
    observacoes: texto(f.get("observacoes")),
    // Campo oculto "off" + caixa "on": marcada envia os dois.
    ativo: f.has("ativo") ? f.getAll("ativo").includes("on") : true,
  };
}

export async function salvarPessoa(_: Estado, f: FormData): Promise<Estado> {
  const id = texto(f.get("id"));
  let novoId: string | null = null;
  const r = await executar(async () => {
    const { supabase } = await getSessao();
    const dados = dadosPessoa(f);
    if (id) {
      checar(await supabase.from("pessoas").update(dados).eq("id", id));
      return "Cadastro atualizado.";
    }
    const { data } = checar(await supabase.from("pessoas").insert(dados).select("id").single());
    novoId = data!.id;
  }, ["/pessoas", `/pessoas/${id}`]);
  if (novoId) redirect(`/pessoas/${novoId}`);
  return r;
}

export async function excluirPessoa(f: FormData) {
  const { supabase } = await getSessao();
  const { error } = await supabase.from("pessoas").delete().eq("id", String(f.get("id")));
  if (error) redirect(`/pessoas/${f.get("id")}?erro=${encodeURIComponent(traduzirErro(error))}`);
  redirect("/pessoas");
}
