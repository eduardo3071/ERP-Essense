import Link from "next/link";
import { notFound } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { getConfig, getContas } from "@/lib/dados";
import { BotaoImprimir, FormAcao, Janela } from "@/components/client";
import { Cabecalho, Campo, Selo, TimbreImpressao, corStatusRepasse } from "@/components/ui";
import { ROTULOS, competencia, competenciaExtenso, data, documento, enderecoCurto, hoje, moeda } from "@/lib/format";
import type { Repasse } from "@/lib/types";
import { cancelarRepasse, pagarRepasse } from "../actions";

type Detalhe = Repasse & {
  proprietario: { id: string; nome: string; cpf_cnpj: string | null; banco: string | null; agencia: string | null; conta: string | null; tipo_conta: string | null; chave_pix: string | null; favorecido: string | null };
  contrato: { id: string; codigo: string; inquilino: { nome: string }; imovel: { codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null } } | null;
  cobranca: { id: string; numero: number; data_pagamento: string | null; valor_pago: number | null } | null;
  conta: { nome: string } | null;
};

export default async function RepassePage({ params }: PageProps<"/repasses/[id]">) {
  const { id } = await params;
  const { supabase, isFinanceiro } = await getSessao();
  const { data: r } = await supabase
    .from("repasses")
    .select(
      "*, proprietario:pessoas(id, nome, cpf_cnpj, banco, agencia, conta, tipo_conta, chave_pix, favorecido), contrato:contratos(id, codigo, inquilino:pessoas!contratos_inquilino_id_fkey(nome), imovel:imoveis(codigo, endereco, numero, complemento, bairro)), cobranca:cobrancas(id, numero, data_pagamento, valor_pago), conta:contas_bancarias(nome)",
    )
    .eq("id", id)
    .maybeSingle<Detalhe>();
  if (!r) notFound();
  const [empresa, contas] = await Promise.all([getConfig(), getContas()]);
  const p = r.proprietario;

  return (
    <>
      <Cabecalho
        voltar={{ href: "/repasses", rotulo: "Repasses" }}
        titulo={`Repasse nº ${r.numero}`}
        subtitulo={
          <span className="flex items-center gap-2">
            <Selo cor={corStatusRepasse[r.status]}>{ROTULOS.statusRepasse[r.status]}</Selo>
            {p.nome} · competência {competencia(r.competencia)}
          </span>
        }
        acoes={
          <>
            <BotaoImprimir>Imprimir demonstrativo</BotaoImprimir>
            {isFinanceiro && r.status === "pendente" && (
              <Janela titulo={`Pagar repasse nº ${r.numero}`} largura="max-w-md" botao="Registrar pagamento">
                <FormAcao acao={pagarRepasse} botao={`Pagar ${moeda(r.valor_liquido)}`} pendente="Registrando…">
                  <input type="hidden" name="id" value={r.id} />
                  <Campo rotulo="Data">
                    <input type="date" name="data_pagamento" required defaultValue={hoje()} className="campo" />
                  </Campo>
                  <Campo rotulo="Conta de saída">
                    <select name="conta_id" className="campo">
                      {contas.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Observação" className="sm:col-span-2">
                    <input name="observacoes" className="campo" />
                  </Campo>
                </FormAcao>
              </Janela>
            )}
            {isFinanceiro && r.status !== "cancelado" && (
              <FormAcao
                acao={cancelarRepasse}
                botao="Cancelar"
                pendente="…"
                className="flex"
                classeBotao="btn-perigo"
                confirmar={r.status === "pago" ? "Cancelar um repasse já pago remove a saída do caixa. Continuar?" : "Cancelar este repasse?"}
              >
                <input type="hidden" name="id" value={r.id} />
              </FormAcao>
            )}
          </>
        }
      />

      <article className="card mx-auto max-w-3xl p-8 print:border-0 print:shadow-none">
        <TimbreImpressao empresa={empresa} />
        <p className="text-xs tracking-[0.2em] text-cobre-600 uppercase">Demonstrativo de repasse</p>
        <h2 className="mt-1 mb-6 text-xl font-medium text-verde-900">
          Nº {r.numero} · {competenciaExtenso(r.competencia.slice(0, 7))}
        </h2>

        <div className="mb-6 grid gap-4 rounded-xl bg-fundo p-4 text-sm sm:grid-cols-2 print:bg-transparent print:p-0">
          <div>
            <p className="text-xs text-grafite/50">Proprietário {Number(r.percentual) < 100 && `(${Number(r.percentual)}% do imóvel)`}</p>
            <p className="font-medium">{p.nome}</p>
            <p className="text-grafite/60">{documento(p.cpf_cnpj)}</p>
          </div>
          {r.contrato && (
            <div>
              <p className="text-xs text-grafite/50">
                Contrato{" "}
                <Link href={`/contratos/${r.contrato.id}`} className="hover:underline">
                  {r.contrato.codigo}
                </Link>{" "}
                · imóvel {r.contrato.imovel.codigo}
              </p>
              <p>{enderecoCurto(r.contrato.imovel)}</p>
              <p className="text-grafite/60">Locatário: {r.contrato.inquilino.nome}</p>
            </div>
          )}
        </div>

        <table className="tabela">
          <thead>
            <tr>
              <th>Descrição</th>
              <th className="text-right">Valor</th>
            </tr>
          </thead>
          <tbody>
            {r.detalhes.map((d, n) => (
              <tr key={n}>
                <td>{d.descricao}</td>
                <td className={`text-right tabular-nums ${Number(d.valor) < 0 ? "text-red-700" : ""}`}>{moeda(d.valor)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="px-4 py-3 font-medium">Valor líquido a repassar</td>
              <td className="px-4 py-3 text-right text-lg font-medium text-verde-900 tabular-nums">{moeda(r.valor_liquido)}</td>
            </tr>
          </tfoot>
        </table>

        <div className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-grafite/50">Dados para crédito</p>
            <p>{[p.banco, p.agencia && `ag. ${p.agencia}`, p.conta && `${p.tipo_conta ?? "conta"} ${p.conta}`].filter(Boolean).join(" · ") || "—"}</p>
            {p.chave_pix && <p>Pix: {p.chave_pix}</p>}
            {p.favorecido && <p>Favorecido: {p.favorecido}</p>}
          </div>
          <div className="sm:text-right">
            {r.cobranca && (
              <p className="text-grafite/60">
                Cobrança nº{" "}
                <Link href={`/cobrancas/${r.cobranca.id}`} className="hover:underline">
                  {r.cobranca.numero}
                </Link>{" "}
                paga em {data(r.cobranca.data_pagamento)}
              </p>
            )}
            <p className="font-medium">{r.status === "pago" ? `Repassado em ${data(r.data_pagamento)}${r.conta ? ` (${r.conta.nome})` : ""}` : `Previsto para ${data(r.data_prevista)}`}</p>
          </div>
        </div>
        {r.observacoes && <p className="mt-4 text-xs text-grafite/60">Obs.: {r.observacoes}</p>}
      </article>
    </>
  );
}
