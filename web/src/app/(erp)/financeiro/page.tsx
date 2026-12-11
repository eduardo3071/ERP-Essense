import Link from "next/link";
import { ArrowDownCircle, ArrowUpCircle, Tags } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getCategorias, getContas, getPessoas } from "@/lib/dados";
import { FormAcao, InputAuto, Janela, SelectAuto } from "@/components/client";
import { Abas, Cabecalho, Campo, Indicador, Selo, Vazio, corStatusMovimento } from "@/components/ui";
import { ROTULOS, data, hoje, mesAtual, moeda, ultimoDiaMes } from "@/lib/format";
import type { Movimento } from "@/lib/types";
import { estornarMovimento, excluirMovimento, pagarMovimento } from "./actions";
import { MovimentoForm } from "./movimento-form";

export const metadata = { title: "Contas a pagar e receber" };

type Linha = Movimento & { categoria: { nome: string } | null; conta: { nome: string } | null; pessoa: { nome: string } | null };

export default async function FinanceiroPage({ searchParams }: PageProps<"/financeiro">) {
  const sp = await searchParams;
  const aba = sp.aba === "receber" || sp.aba === "extrato" ? sp.aba : "pagar";
  const mes = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : mesAtual();
  const status = typeof sp.status === "string" ? sp.status : "todos";
  const contaFiltro = typeof sp.conta === "string" ? sp.conta : "";
  const { supabase, isFinanceiro } = await getSessao();

  let consulta = supabase
    .from("movimentos")
    .select("*, categoria:categorias(nome), conta:contas_bancarias(nome), pessoa:pessoas(nome)")
    .limit(2000);
  if (aba === "extrato") {
    consulta = consulta.eq("status", "pago").gte("data_pagamento", `${mes}-01`).lte("data_pagamento", ultimoDiaMes(mes)).order("data_pagamento");
    if (contaFiltro) consulta = consulta.eq("conta_id", contaFiltro);
  } else {
    consulta = consulta.eq("tipo", aba === "pagar" ? "despesa" : "receita").order("vencimento");
    if (status === "vencidos") consulta = consulta.eq("status", "aberto").lt("vencimento", hoje());
    else {
      consulta = consulta.gte("vencimento", `${mes}-01`).lte("vencimento", ultimoDiaMes(mes));
      if (status !== "todos") consulta = consulta.eq("status", status);
    }
  }
  const [{ data: dados }, categorias, contas, pessoas] = await Promise.all([consulta, getCategorias(), getContas(), getPessoas()]);
  const movs = (dados ?? []) as unknown as Linha[];
  const valor = (m: Movimento) => Number(m.valor_pago ?? m.valor);
  const abertos = movs.filter((m) => m.status === "aberto");
  const pagos = movs.filter((m) => m.status === "pago");
  const vencidos = abertos.filter((m) => m.vencimento < hoje());

  const base = `/financeiro?mes=${mes}`;
  const formNovo = (tipo: "receita" | "despesa") => (
    <Janela
      titulo={tipo === "receita" ? "Nova conta a receber" : "Nova conta a pagar"}
      largura="max-w-2xl"
      classeBotao={tipo === "receita" ? "btn-secundario" : "btn-primario"}
      botao={
        tipo === "receita" ? (
          <>
            <ArrowDownCircle size={16} /> A receber
          </>
        ) : (
          <>
            <ArrowUpCircle size={16} /> A pagar
          </>
        )
      }
    >
      <MovimentoForm tipo={tipo} categorias={categorias} contas={contas} pessoas={pessoas} />
    </Janela>
  );

  // Saldo corrido do extrato, calculado antes de desenhar a tabela.
  const saldos = movs.reduce<number[]>((acc, m) => [...acc, (acc.at(-1) ?? 0) + (m.tipo === "receita" ? 1 : -1) * valor(m)], []);

  return (
    <>
      <Cabecalho
        titulo="Contas a pagar e receber"
        subtitulo="Despesas e receitas próprias da imobiliária. Aluguéis e repasses entram automaticamente pelas cobranças e repasses."
        acoes={
          isFinanceiro && (
            <>
              <Link href="/financeiro/categorias" className="btn-secundario">
                <Tags size={16} /> Categorias
              </Link>
              {formNovo("receita")}
              {formNovo("despesa")}
            </>
          )
        }
      />
      <Abas
        base={base}
        ativa={aba}
        abas={[
          { id: "pagar", rotulo: "A pagar" },
          { id: "receber", rotulo: "A receber" },
          { id: "extrato", rotulo: "Extrato (realizado)" },
        ]}
      />

      <form className="mb-4 flex flex-wrap items-center gap-2">
        <input type="hidden" name="aba" value={aba} />
        <InputAuto type="month" name="mes" defaultValue={mes} className="campo w-auto" aria-label="Mês" />
        {aba === "extrato" ? (
          <SelectAuto name="conta" defaultValue={contaFiltro} className="campo w-auto">
            <option value="">Todas as contas</option>
            {contas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </SelectAuto>
        ) : (
          <SelectAuto name="status" defaultValue={status} className="campo w-auto">
            <option value="todos">Todas as situações</option>
            {Object.entries(ROTULOS.statusMovimento).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
            <option value="vencidos">Vencidos (todos os meses)</option>
          </SelectAuto>
        )}
      </form>

      {aba === "extrato" ? (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Indicador rotulo="Entradas" valor={moeda(pagos.filter((m) => m.tipo === "receita").reduce((s, m) => s + valor(m), 0))} />
          <Indicador rotulo="Saídas" valor={moeda(pagos.filter((m) => m.tipo === "despesa").reduce((s, m) => s + valor(m), 0))} />
          <Indicador rotulo="Resultado do mês" valor={moeda(pagos.reduce((s, m) => s + (m.tipo === "receita" ? valor(m) : -valor(m)), 0))} />
        </div>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <Indicador rotulo={aba === "pagar" ? "A pagar" : "A receber"} valor={moeda(abertos.reduce((s, m) => s + Number(m.valor), 0))} detalhe={`${abertos.length} em aberto`} />
          <Indicador rotulo="Vencidos" valor={moeda(vencidos.reduce((s, m) => s + Number(m.valor), 0))} detalhe={`${vencidos.length} lançamento(s)`} destaque={vencidos.length ? "vermelho" : undefined} />
          <Indicador rotulo={aba === "pagar" ? "Pagos" : "Recebidos"} valor={moeda(pagos.reduce((s, m) => s + valor(m), 0))} detalhe={`${pagos.length} lançamento(s)`} />
        </div>
      )}

      {movs.length === 0 ? (
        <Vazio titulo="Nenhum lançamento neste filtro" />
      ) : (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>{aba === "extrato" ? "Data" : "Vencimento"}</th>
                <th>Descrição</th>
                <th>Categoria</th>
                <th>{aba === "extrato" ? "Conta" : "Pessoa"}</th>
                <th className="text-right">Valor</th>
                {aba === "extrato" ? <th className="text-right">Saldo do período</th> : <th>Situação</th>}
                {aba !== "extrato" && <th></th>}
              </tr>
            </thead>
            <tbody>
              {movs.map((m, n) => {
                const sinal = m.tipo === "receita" ? 1 : -1;
                const vencido = m.status === "aberto" && m.vencimento < hoje();
                return (
                  <tr key={m.id}>
                    <td className={vencido ? "font-medium text-red-700" : ""}>{data(aba === "extrato" ? m.data_pagamento : m.vencimento)}</td>
                    <td>
                      {m.descricao}
                      {m.documento && <span className="block text-xs text-grafite/50">doc. {m.documento}</span>}
                      {m.cobranca_id && (
                        <Link href={`/cobrancas/${m.cobranca_id}`} className="block text-xs text-verde-700 hover:underline">
                          ver cobrança
                        </Link>
                      )}
                      {m.repasse_id && (
                        <Link href={`/repasses/${m.repasse_id}`} className="block text-xs text-verde-700 hover:underline">
                          ver repasse
                        </Link>
                      )}
                    </td>
                    <td className="text-grafite/70">{m.categoria?.nome ?? "—"}</td>
                    <td className="text-grafite/70">{(aba === "extrato" ? m.conta?.nome : m.pessoa?.nome) ?? "—"}</td>
                    <td className={`text-right tabular-nums ${aba === "extrato" ? (sinal > 0 ? "text-verde-700" : "text-red-700") : ""}`}>
                      {aba === "extrato" && sinal < 0 ? "−" : ""}
                      {moeda(aba === "extrato" ? valor(m) : m.valor)}
                      {aba !== "extrato" && m.status === "pago" && <span className="block text-xs text-grafite/50">em {data(m.data_pagamento)}</span>}
                    </td>
                    {aba === "extrato" ? (
                      <td className="text-right tabular-nums">{moeda(saldos[n])}</td>
                    ) : (
                      <td>
                        <Selo cor={vencido ? "vermelho" : corStatusMovimento[m.status]}>{vencido ? "Vencido" : ROTULOS.statusMovimento[m.status]}</Selo>
                      </td>
                    )}
                    {aba !== "extrato" && (
                      <td className="text-right whitespace-nowrap">
                        {isFinanceiro && m.status === "aberto" && (
                          <div className="flex justify-end gap-2">
                            <Janela titulo={m.tipo === "receita" ? "Registrar recebimento" : "Registrar pagamento"} largura="max-w-md" classeBotao="btn-primario btn-sm" botao="Baixar">
                              <FormAcao acao={pagarMovimento} botao="Confirmar">
                                <input type="hidden" name="id" value={m.id} />
                                <Campo rotulo="Data">
                                  <input type="date" name="data_pagamento" required defaultValue={hoje()} className="campo" />
                                </Campo>
                                <Campo rotulo="Valor (R$)">
                                  <input name="valor_pago" inputMode="decimal" defaultValue={String(m.valor).replace(".", ",")} className="campo" />
                                </Campo>
                                <Campo rotulo="Conta" className="sm:col-span-2">
                                  <select name="conta_id" defaultValue={m.conta_id ?? contas[0]?.id} className="campo">
                                    {contas.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.nome}
                                      </option>
                                    ))}
                                  </select>
                                </Campo>
                              </FormAcao>
                            </Janela>
                            <Janela titulo="Editar lançamento" largura="max-w-2xl" classeBotao="btn-secundario btn-sm" botao="Editar">
                              <MovimentoForm m={m} tipo={m.tipo} categorias={categorias} contas={contas} pessoas={pessoas} />
                            </Janela>
                            <FormAcao acao={excluirMovimento} botao="Excluir" pendente="…" className="flex" classeBotao="btn-perigo btn-sm" confirmar="Excluir este lançamento?">
                              <input type="hidden" name="id" value={m.id} />
                            </FormAcao>
                          </div>
                        )}
                        {isFinanceiro && m.status === "pago" && !m.cobranca_id && !m.repasse_id && (
                          <FormAcao acao={estornarMovimento} botao="Estornar" pendente="…" className="flex justify-end" classeBotao="text-xs text-red-700 hover:underline" confirmar="Desfazer a baixa deste lançamento?">
                            <input type="hidden" name="id" value={m.id} />
                          </FormAcao>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
