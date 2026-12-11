import Link from "next/link";
import { UserPlus } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Tabela, Vazio, corPapel } from "@/components/ui";
import { ROTULOS, documento, limparBusca } from "@/lib/format";
import type { Papel, Pessoa } from "@/lib/types";
import { PessoaForm } from "./pessoa-form";

export const metadata = { title: "Pessoas" };

export default async function PessoasPage({ searchParams }: PageProps<"/pessoas">) {
  const sp = await searchParams;
  const papel = typeof sp.papel === "string" && sp.papel in ROTULOS.papel ? (sp.papel as Papel) : undefined;
  const q = typeof sp.q === "string" ? limparBusca(sp.q) : "";
  const inativos = sp.inativos === "1";

  const { supabase } = await getSessao();
  let consulta = supabase.from("pessoas").select("*", { count: "exact" }).order("nome").limit(300);
  if (papel) consulta = consulta.contains("papeis", [papel]);
  if (!inativos) consulta = consulta.eq("ativo", true);
  if (q) consulta = consulta.or(`nome.ilike.%${q}%,cpf_cnpj.ilike.%${q.replace(/\D/g, "") || q}%,email.ilike.%${q}%`);
  const { data, count } = await consulta;
  const pessoas = (data ?? []) as Pessoa[];

  return (
    <>
      <Cabecalho
        titulo="Pessoas"
        subtitulo="Proprietários, inquilinos, fiadores e fornecedores"
        acoes={
          <Janela titulo="Nova pessoa" largura="max-w-4xl" botao={<><UserPlus size={16} /> Nova pessoa</>}>
            <PessoaForm papelPadrao={papel} />
          </Janela>
        }
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Nome, CPF/CNPJ ou e-mail" className="campo max-w-xs" />
        <SelectAuto name="papel" defaultValue={papel ?? ""} className="campo w-auto">
          <option value="">Todos os papéis</option>
          {Object.entries(ROTULOS.papel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}s
            </option>
          ))}
        </SelectAuto>
        <label className="flex items-center gap-2 text-sm text-grafite/70">
          <input type="checkbox" name="inativos" value="1" defaultChecked={inativos} className="size-4 accent-verde-900" /> incluir inativos
        </label>
        <button className="btn-secundario">Filtrar</button>
      </form>

      {pessoas.length === 0 ? (
        <Vazio titulo="Nenhuma pessoa encontrada" texto="Cadastre proprietários e inquilinos para criar imóveis e contratos." />
      ) : (
        <>
          <Tabela>
            <thead>
              <tr>
                <th>Nome</th>
                <th>CPF / CNPJ</th>
                <th>Contato</th>
                <th>Cidade</th>
                <th>Papéis</th>
              </tr>
            </thead>
            <tbody>
              {pessoas.map((p) => (
                <tr key={p.id} className={p.ativo ? "" : "opacity-50"}>
                  <td>
                    <Link href={`/pessoas/${p.id}`} className="link">
                      {p.nome}
                    </Link>
                  </td>
                  <td className="tabular-nums">{documento(p.cpf_cnpj)}</td>
                  <td className="text-grafite/70">{[p.celular || p.telefone, p.email].filter(Boolean).join(" · ") || "—"}</td>
                  <td>{[p.cidade, p.uf].filter(Boolean).join("/") || "—"}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {p.papeis.map((x) => (
                        <Selo key={x} cor={corPapel[x]}>
                          {ROTULOS.papel[x]}
                        </Selo>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabela>
          <p className="mt-3 text-xs text-grafite/50">{count} cadastro(s){(count ?? 0) > 300 ? " — mostrando os 300 primeiros; refine a busca." : ""}</p>
        </>
      )}
    </>
  );
}
