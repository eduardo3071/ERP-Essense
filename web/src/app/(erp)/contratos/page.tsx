import Link from "next/link";
import { Plus } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getConfig, getImoveisSelect, getPessoas } from "@/lib/dados";
import { Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Selo, Tabela, Vazio, corStatusContrato } from "@/components/ui";
import { ROTULOS, data, enderecoCurto, hoje, limparBusca, moeda, somarDias } from "@/lib/format";
import type { Contrato } from "@/lib/types";
import { ContratoForm } from "./contrato-form";

export const metadata = { title: "Contratos" };

type Linha = Contrato & {
  imovel: { codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null } | null;
  inquilino: { nome: string } | null;
};

export default async function ContratosPage({ searchParams }: PageProps<"/contratos">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "ativo";
  const q = typeof sp.q === "string" ? limparBusca(sp.q) : "";
  const { supabase } = await getSessao();

  let consulta = supabase
    .from("contratos")
    .select("*, imovel:imoveis(codigo, endereco, numero, complemento, bairro), inquilino:pessoas!contratos_inquilino_id_fkey(nome)")
    .order("codigo", { ascending: false })
    .limit(500);
  if (status !== "todos") consulta = consulta.eq("status", status);
  if (q) consulta = consulta.ilike("codigo", `%${q}%`);
  const [{ data: dados }, imoveis, pessoas, padroes] = await Promise.all([consulta, getImoveisSelect(), getPessoas(), getConfig()]);
  const contratos = (dados ?? []) as unknown as Linha[];
  const total = contratos.filter((c) => c.status === "ativo").reduce((s, c) => s + Number(c.valor_aluguel), 0);
  const vencendo = somarDias(hoje(), 60);

  return (
    <>
      <Cabecalho
        titulo="Contratos de locação"
        subtitulo={status === "ativo" ? `${contratos.length} ativo(s) · carteira mensal de ${moeda(total)}` : `${contratos.length} contrato(s)`}
        acoes={
          <Janela titulo="Novo contrato de locação" largura="max-w-4xl" abertaInicial={sp.novo === "1"} botao={<><Plus size={16} /> Novo contrato</>}>
            <ContratoForm imoveis={imoveis} pessoas={pessoas} imovelPadrao={typeof sp.imovel === "string" ? sp.imovel : undefined} padroes={padroes} />
          </Janela>
        }
      />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} placeholder="Código do contrato" className="campo max-w-xs" />
        <SelectAuto name="status" defaultValue={status} className="campo w-auto">
          {Object.entries(ROTULOS.statusContrato).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="todos">Todos</option>
        </SelectAuto>
        <button className="btn-secundario">Filtrar</button>
      </form>
      {contratos.length === 0 ? (
        <Vazio titulo="Nenhum contrato encontrado" texto="Cadastre o imóvel, o proprietário e o inquilino e crie o contrato de locação." />
      ) : (
        <Tabela>
          <thead>
            <tr>
              <th>Contrato</th>
              <th>Imóvel</th>
              <th>Inquilino</th>
              <th>Vigência</th>
              <th className="text-right">Aluguel</th>
              <th>Venc.</th>
              <th>Situação</th>
            </tr>
          </thead>
          <tbody>
            {contratos.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/contratos/${c.id}`} className="link">
                    {c.codigo}
                  </Link>
                </td>
                <td>
                  {c.imovel?.codigo} <span className="text-grafite/60">{enderecoCurto(c.imovel)}</span>
                </td>
                <td>{c.inquilino?.nome}</td>
                <td className="whitespace-nowrap">
                  {data(c.data_inicio)} → {data(c.data_fim)}
                  {c.status === "ativo" && c.data_fim && c.data_fim <= vencendo && (
                    <span className="ml-2">
                      <Selo cor={c.data_fim < hoje() ? "vermelho" : "amarelo"}>{c.data_fim < hoje() ? "prazo vencido" : "vence em breve"}</Selo>
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums">{moeda(c.valor_aluguel)}</td>
                <td>dia {c.dia_vencimento}</td>
                <td>
                  <Selo cor={corStatusContrato[c.status]}>{ROTULOS.statusContrato[c.status]}</Selo>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
    </>
  );
}
