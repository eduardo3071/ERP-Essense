import Link from "next/link";
import { apiSegura } from "@/lib/api";
import { getConfig, getPessoas } from "@/lib/dados";
import { BotaoImprimir } from "@/components/client";
import { Aviso, Cabecalho, Selo, TimbreImpressao, Vazio, corStatusRepasse } from "@/components/ui";
import { ROTULOS, competencia, data, documento, enderecoCurto, hoje, moeda } from "@/lib/format";
import type { Repasse } from "@/lib/types";

export const metadata = { title: "Extrato do proprietário" };

type Extrato = {
  proprietario: { id: string; nome: string; cpf_cnpj: string | null; banco: string | null; agencia: string | null; conta: string | null; chave_pix: string | null } | null;
  repasses: (Repasse & { contrato: { codigo: string; imovel: { codigo: string; endereco: string; numero: string | null; bairro: string | null }; inquilino: { nome: string } } | null })[];
  totais: Record<"valor_bruto" | "taxa_administracao" | "taxa_intermediacao" | "deducoes" | "creditos" | "valor_liquido", string>;
};

const valida = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export default async function ExtratoPage({ searchParams }: PageProps<"/relatorios/extrato-proprietario">) {
  const sp = await searchParams;
  const pessoa = typeof sp.pessoa === "string" ? sp.pessoa : "";
  const fim = valida(sp.fim) ? (sp.fim as string) : hoje();
  const inicio = valida(sp.inicio) ? (sp.inicio as string) : `${fim.slice(0, 4)}-01-01`;
  const [proprietarios, empresa] = await Promise.all([getPessoas("proprietario"), getConfig()]);
  const r = pessoa ? await apiSegura<Extrato>(`/relatorios/extrato-proprietario?pessoa_id=${pessoa}&inicio=${inicio}&fim=${fim}`) : null;
  const e = r?.dados;

  return (
    <>
      <Cabecalho voltar={{ href: "/relatorios", rotulo: "Relatórios" }} titulo="Extrato do proprietário" subtitulo="Repasses por competência, com taxas e deduções" acoes={e && <BotaoImprimir />} />
      <form className="mb-6 flex flex-wrap items-end gap-2 print:hidden">
        <label>
          <span className="rotulo">Proprietário</span>
          <select name="pessoa" defaultValue={pessoa} required className="campo w-72">
            <option value="">Escolha…</option>
            {proprietarios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="rotulo">Competência de</span>
          <input type="date" name="inicio" defaultValue={inicio} className="campo" />
        </label>
        <label>
          <span className="rotulo">até</span>
          <input type="date" name="fim" defaultValue={fim} className="campo" />
        </label>
        <button className="btn-secundario">Gerar</button>
      </form>
      {r?.erro && <Aviso cor="vermelho">{r.erro}</Aviso>}
      {!pessoa && <Vazio titulo="Escolha um proprietário" />}
      {e && e.proprietario && (
        <article className="card p-6 print:border-0 print:shadow-none">
          <div className="hidden print:block">
            <TimbreImpressao empresa={empresa} />
          </div>
          <div className="mb-4 flex flex-wrap justify-between gap-4">
            <div>
              <p className="text-xs tracking-[0.2em] text-cobre-600 uppercase">Extrato de repasses</p>
              <h2 className="text-xl font-medium text-verde-900">{e.proprietario.nome}</h2>
              <p className="text-sm text-grafite/60">{documento(e.proprietario.cpf_cnpj)}</p>
            </div>
            <p className="text-sm text-grafite/70">
              Competências de {data(inicio)} a {data(fim)}
            </p>
          </div>
          {e.repasses.length === 0 ? (
            <p className="text-sm text-grafite/60">Nenhum repasse no período.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Comp.</th>
                    <th>Imóvel / inquilino</th>
                    <th className="text-right">Recebido</th>
                    <th className="text-right">Taxas</th>
                    <th className="text-right">Deduções</th>
                    <th className="text-right">Líquido</th>
                    <th>Repasse</th>
                  </tr>
                </thead>
                <tbody>
                  {e.repasses.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <Link href={`/repasses/${x.id}`} className="link">
                          {competencia(x.competencia)}
                        </Link>
                      </td>
                      <td>
                        {x.contrato?.imovel.codigo} {enderecoCurto(x.contrato?.imovel)}
                        <span className="block text-xs text-grafite/55">{x.contrato?.inquilino.nome}</span>
                      </td>
                      <td className="text-right tabular-nums">{moeda(x.valor_bruto)}</td>
                      <td className="text-right tabular-nums">{moeda(Number(x.taxa_administracao) + Number(x.taxa_intermediacao))}</td>
                      <td className="text-right tabular-nums">{moeda(Number(x.deducoes) - Number(x.creditos))}</td>
                      <td className="text-right font-medium tabular-nums">{moeda(x.valor_liquido)}</td>
                      <td>
                        <Selo cor={corStatusRepasse[x.status]}>{x.status === "pago" ? `pago ${data(x.data_pagamento)}` : ROTULOS.statusRepasse[x.status]}</Selo>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="font-medium">
                    <td className="px-4 py-3" colSpan={2}>
                      Totais
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{moeda(e.totais.valor_bruto)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{moeda(Number(e.totais.taxa_administracao) + Number(e.totais.taxa_intermediacao))}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{moeda(Number(e.totais.deducoes) - Number(e.totais.creditos))}</td>
                    <td className="px-4 py-3 text-right text-verde-900 tabular-nums">{moeda(e.totais.valor_liquido)}</td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </article>
      )}
    </>
  );
}
