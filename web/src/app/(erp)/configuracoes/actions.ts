"use server";

import { exigirAdmin } from "@/lib/auth";
import { texto } from "@/lib/format";
import { checar, executar, type Estado } from "@/lib/estado";

const CHAVES = [
  "empresa_nome",
  "empresa_cnpj",
  "empresa_creci",
  "empresa_endereco",
  "empresa_telefone",
  "empresa_email",
  "taxa_adm_padrao",
  "dias_repasse",
  "multa_padrao",
  "juros_padrao",
];

export async function salvarConfiguracoes(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirAdmin();
    checar(await supabase.from("configuracoes").upsert(CHAVES.map((chave) => ({ chave, valor: texto(f.get(chave)) }))));
    return "Configurações salvas.";
  }, ["/configuracoes", "/", "/contratos"]);
}
