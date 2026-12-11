import Link from "next/link";
import { Plus } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getPessoas } from "@/lib/dados";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Tabela, Vazio, corStatusImovel } from "@/components/ui";
import { ROTULOS, enderecoCurto, limparBusca, moeda } from "@/lib/format";
import type { Imovel } from "@/lib/types";
import { ImovelForm } from "./imovel-form";

export const metadata = { title: "Imóveis" };

type Linha = Imovel & { donos: { percentual: number; pessoa: { nome: string } | null }[] };

export default async function ImoveisPage({ searchParams }: PageProps<"/imoveis">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && sp.status in ROTULOS.statusImovel ? sp.status : "";
  const q = typeof sp.q === "string" ? limparBusca(sp.q) : "";
  const { supabase } = await getSessao();

  let consulta = supabase.from("imoveis").select("*, donos:imovel_proprietarios(percentual, pessoa:pessoas(nome))").order("codigo").limit(500);
  if (status) consulta = consulta.eq("status", status);
  else consulta = consulta.neq("status", "inativo");
  if (q) consulta = consulta.or(`codigo.ilike.%${q}%,endereco.ilike.%${q}%,bairro.ilike.%${q}%,condominio_nome.ilike.%${q}%`);
  const [{ data }, proprietarios] = await Promise.all([consulta, getPessoas("proprietario")]);
  const imoveis = (data ?? []) as unknown as Linha[];

  return (
    <>
      <Cabecalho
        titulo="Imóveis"
        subtitulo="Carteira de imóveis administrados"
        acoes={
          <Janela titulo="Novo imóvel" largura="max-w-4xl" botao={<><Plus size={16} /> Novo imóvel</>}>
            <ImovelForm proprietarios={proprietarios} />
          </Janela>
        }
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Código, endereço, bairro ou condomínio" className="campo max-w-xs" />
        <SelectAuto name="status" defaultValue={status} className="campo w-auto">
          <option value="">Ativos (todas as situações)</option>
          {Object.entries(ROTULOS.statusImovel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </SelectAuto>
        <button className="btn-secundario">Filtrar</button>
      </form>
      {imoveis.length === 0 ? (
        <Vazio titulo="Nenhum imóvel encontrado" texto="Cadastre os imóveis administrados e ligue cada um ao(s) proprietário(s)." />
      ) : (
        <Tabela>
          <thead>
            <tr>
              <th>Código</th>
              <th>Imóvel</th>
              <th>Proprietário(s)</th>
              <th className="text-right">Aluguel</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {imoveis.map((i) => (
              <tr key={i.id}>
                <td>
                  <Link href={`/imoveis/${i.id}`} className="link">
                    {i.codigo}
                  </Link>
                </td>
                <td>
                  <span className="block">{enderecoCurto(i)}</span>
                  <span className="text-xs text-grafite/55">
                    {i.tipo}
                    {i.cidade ? ` · ${i.cidade}/${i.uf ?? ""}` : ""}
                  </span>
                </td>
                <td className="text-grafite/80">
                  {i.donos.length ? i.donos.map((d) => `${d.pessoa?.nome}${i.donos.length > 1 ? ` (${d.percentual}%)` : ""}`).join(", ") : <span className="text-red-700">sem proprietário</span>}
                </td>
                <td className="text-right tabular-nums">{moeda(i.valor_aluguel)}</td>
                <td>
                  <Selo cor={corStatusImovel[i.status]}>{ROTULOS.statusImovel[i.status]}</Selo>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
    </>
  );
}
