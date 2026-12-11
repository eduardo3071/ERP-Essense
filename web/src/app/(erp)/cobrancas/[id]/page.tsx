import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { getConfig, getContas } from "@/lib/dados";
import { BotaoImprimir, FormAcao, Janela } from "@/components/client";
import { Cabecalho, Campo, Selo, TimbreImpressao, corStatusCobranca } from "@/components/ui";
import { ROTULOS, competencia, competenciaExtenso, data, documento, enderecoCurto, hoje, moeda } from "@/lib/format";
import type { Cobranca, CobrancaItem } from "@/lib/types";
import { adicionarItem, cancelarCobranca, estornarCobranca, removerItem } from "../actions";
import { BaixaForm } from "../baixa-form";

type Detalhe = Cobranca & {
  itens: CobrancaItem[];
  conta: { nome: string } | null;
  contrato: {
    id: string;
    codigo: string;
    multa_atraso: number;
    juros_mes: number;
    desconto_pontualidade: number;
    inquilino: { nome: string; cpf_cnpj: string | null; email: string | null };
    imovel: { codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null; cidade: string | null; uf: string | null };
  };
};

export default async function CobrancaPage({ params }: PageProps<"/cobrancas/[id]">) {
  const { id } = await params;
  const { supabase, isFinanceiro } = await getSessao();
  const { data: c } = await supabase
    .from("cobrancas")
    .select(
      "*, itens:cobranca_itens(*), conta:contas_bancarias(nome), contrato:contratos(id, codigo, multa_atraso, juros_mes, desconto_pontualidade, inquilino:pessoas!contratos_inquilino_id_fkey(nome, cpf_cnpj, email), imovel:imoveis(codigo, endereco, numero, complemento, bairro, cidade, uf))",
    )
    .eq("id", id)
    .maybeSingle<Detalhe>();
  if (!c) notFound();
  const [empresa, contas] = await Promise.all([getConfig(), getContas()]);
  const paga = c.status === "paga";
  const atrasada = c.status === "aberta" && c.vencimento < hoje();
  const itens = [...c.itens].sort((a, b) => (a.tipo === "aluguel" ? -1 : b.tipo === "aluguel" ? 1 : 0));

  return (
    <>
      <Cabecalho
        voltar={{ href: `/cobrancas?mes=${c.competencia.slice(0, 7)}`, rotulo: "Cobranças" }}
        titulo={`Cobrança nº ${c.numero}`}
        subtitulo={
          <span className="flex items-center gap-2">
            <Selo cor={atrasada ? "vermelho" : corStatusCobranca[c.status]}>{atrasada ? "Vencida" : ROTULOS.statusCobranca[c.status]}</Selo>
            Contrato{" "}
            <Link href={`/contratos/${c.contrato.id}`} className="link">
              {c.contrato.codigo}
            </Link>
            · competência {competencia(c.competencia)}
          </span>
        }
        acoes={
          <>
            <BotaoImprimir>{paga ? "Imprimir recibo" : "Imprimir fatura"}</BotaoImprimir>
            {isFinanceiro && c.status === "aberta" && (
              <>
                <Janela titulo={`Baixa da cobrança nº ${c.numero}`} largura="max-w-xl" botao="Registrar pagamento">
                  <BaixaForm id={c.id} hoje={hoje()} contas={contas} />
                </Janela>
                <Janela titulo="Incluir item na cobrança" largura="max-w-lg" classeBotao="btn-secundario" botao="Incluir item">
                  <FormAcao acao={adicionarItem}>
                    <input type="hidden" name="cobranca_id" value={c.id} />
                    <Campo rotulo="Descrição" className="sm:col-span-2">
                      <input name="descricao" required className="campo" />
                    </Campo>
                    <Campo rotulo="Valor (R$)">
                      <input name="valor" inputMode="decimal" required className="campo" />
                    </Campo>
                    <Campo rotulo="Tipo">
                      <select name="natureza" className="campo">
                        <option value="debito">Acréscimo</option>
                        <option value="credito">Desconto</option>
                      </select>
                    </Campo>
                    <label className="flex items-center gap-2 text-sm sm:col-span-2">
                      <input type="checkbox" name="repassar" defaultChecked className="size-4 accent-verde-900" /> Repassar ao proprietário
                    </label>
                  </FormAcao>
                </Janela>
                <FormAcao acao={cancelarCobranca} botao="Cancelar cobrança" pendente="…" className="flex" classeBotao="btn-perigo" confirmar="Cancelar esta cobrança?">
                  <input type="hidden" name="id" value={c.id} />
                </FormAcao>
              </>
            )}
            {isFinanceiro && paga && !c.repasse_gerado && (
              <FormAcao acao={estornarCobranca} botao="Estornar baixa" pendente="…" className="flex" classeBotao="btn-perigo" confirmar="Desfazer o pagamento desta cobrança? A entrada no caixa será removida.">
                <input type="hidden" name="id" value={c.id} />
              </FormAcao>
            )}
          </>
        }
      />

      {/* Documento: fatura (em aberto) ou recibo (paga) */}
      <article className="card mx-auto max-w-3xl p-8 print:border-0 print:shadow-none">
        <TimbreImpressao empresa={empresa} />
        <div className="mb-6 flex items-start justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.2em] text-cobre-600 uppercase">{paga ? "Recibo de aluguel" : "Fatura de aluguel"}</p>
            <h2 className="mt-1 text-xl font-medium text-verde-900">
              Nº {c.numero} · {competenciaExtenso(c.competencia.slice(0, 7))}
            </h2>
          </div>
          <div className="text-right">
            <p className="text-xs text-grafite/50">{paga ? "Pago em" : "Vencimento"}</p>
            <p className="text-lg font-medium text-verde-900">{data(paga ? c.data_pagamento : c.vencimento)}</p>
          </div>
        </div>

        <div className="mb-6 grid gap-4 rounded-xl bg-fundo p-4 text-sm sm:grid-cols-2 print:bg-transparent print:p-0">
          <div>
            <p className="text-xs text-grafite/50">Locatário</p>
            <p className="font-medium">{c.contrato.inquilino.nome}</p>
            <p className="text-grafite/60">{documento(c.contrato.inquilino.cpf_cnpj)}</p>
          </div>
          <div>
            <p className="text-xs text-grafite/50">Imóvel ({c.contrato.imovel.codigo}) · contrato {c.contrato.codigo}</p>
            <p>{enderecoCurto(c.contrato.imovel)}</p>
            <p className="text-grafite/60">{[c.contrato.imovel.cidade, c.contrato.imovel.uf].filter(Boolean).join("/")}</p>
          </div>
        </div>

        <table className="tabela">
          <thead>
            <tr>
              <th>Descrição</th>
              <th className="text-right">Valor</th>
              {isFinanceiro && c.status === "aberta" && <th className="print:hidden"></th>}
            </tr>
          </thead>
          <tbody>
            {itens.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.descricao}
                  {!i.repassar && <span className="ml-2 text-xs text-grafite/40 print:hidden">(não repassa)</span>}
                </td>
                <td className={`text-right tabular-nums ${Number(i.valor) < 0 ? "text-verde-700" : ""}`}>{moeda(i.valor)}</td>
                {isFinanceiro && c.status === "aberta" && (
                  <td className="text-right print:hidden">
                    {i.tipo !== "aluguel" && (
                      <FormAcao acao={removerItem} botao="remover" pendente="…" className="flex justify-end" classeBotao="text-xs text-red-700 hover:underline" confirmar="Remover este item?">
                        <input type="hidden" name="cobranca_id" value={c.id} />
                        <input type="hidden" name="item_id" value={i.id} />
                      </FormAcao>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="px-4 py-3 font-medium">Total da fatura</td>
              <td className="px-4 py-3 text-right text-lg font-medium text-verde-900 tabular-nums">{moeda(c.valor)}</td>
            </tr>
            {paga && (
              <>
                {Number(c.multa) + Number(c.juros) > 0 && (
                  <tr>
                    <td className="px-4 py-1 text-red-700">Multa e juros por atraso</td>
                    <td className="px-4 py-1 text-right text-red-700 tabular-nums">{moeda(Number(c.multa) + Number(c.juros))}</td>
                  </tr>
                )}
                {Number(c.desconto) > 0 && (
                  <tr>
                    <td className="px-4 py-1 text-verde-700">Desconto de pontualidade</td>
                    <td className="px-4 py-1 text-right text-verde-700 tabular-nums">− {moeda(c.desconto)}</td>
                  </tr>
                )}
                <tr>
                  <td className="px-4 py-3 font-medium">Valor recebido</td>
                  <td className="px-4 py-3 text-right text-lg font-medium text-verde-900 tabular-nums">{moeda(c.valor_pago)}</td>
                </tr>
              </>
            )}
          </tfoot>
        </table>

        {paga ? (
          <p className="mt-6 text-sm leading-relaxed">
            Recebemos de <b>{c.contrato.inquilino.nome}</b> a importância de <b>{moeda(c.valor_pago)}</b> referente ao aluguel e encargos de {competenciaExtenso(c.competencia.slice(0, 7))} do imóvel acima,
            em {data(c.data_pagamento)}
            {c.forma_pagamento ? `, via ${ROTULOS.formaPagamento[c.forma_pagamento as keyof typeof ROTULOS.formaPagamento] ?? c.forma_pagamento}` : ""}. Damos plena quitação deste valor.
          </p>
        ) : (
          <p className="mt-6 text-xs leading-relaxed text-grafite/60">
            {Number(c.contrato.desconto_pontualidade) > 0 && <>Pagando até o vencimento, desconto de {moeda(c.contrato.desconto_pontualidade)}. </>}
            Após o vencimento: multa de {c.contrato.multa_atraso}% e juros de {c.contrato.juros_mes}% ao mês, proporcionais aos dias de atraso.
          </p>
        )}
        {paga && (
          <div className="mt-14 grid place-items-center text-center text-sm">
            <span className="w-72 border-t border-grafite/40 pt-2">{empresa.empresa_nome}</span>
          </div>
        )}
        {c.observacoes && <p className="mt-6 text-xs text-grafite/60">Obs.: {c.observacoes}</p>}
        {paga && c.conta && <p className="mt-2 text-xs text-grafite/40 print:hidden">Entrada registrada na conta {c.conta.nome}.</p>}
      </article>
    </>
  );
}
