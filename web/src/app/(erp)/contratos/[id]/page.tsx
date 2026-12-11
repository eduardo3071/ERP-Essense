import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarX2, Pencil, Plus, Receipt, TrendingUp } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getConfig, getImoveisSelect, getPessoas } from "@/lib/dados";
import { FormAcao, Janela } from "@/components/client";
import { Cabecalho, Campo, Dado, Secao, Selo, corStatusCobranca, corStatusContrato, corStatusRepasse } from "@/components/ui";
import { ROTULOS, competencia, data, documento, enderecoCurto, hoje, mesAtual, moeda, percentual } from "@/lib/format";
import type { Cobranca, Contrato, Lancamento, Reajuste, Repasse } from "@/lib/types";
import {
  adicionarFiador,
  aplicarReajuste,
  encerrarContrato,
  excluirLancamento,
  gerarCobrancaContrato,
  reativarContrato,
  removerFiador,
  salvarLancamento,
} from "../actions";
import { ContratoForm } from "../contrato-form";

type Detalhe = Contrato & {
  imovel: { id: string; codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null; cidade: string | null; uf: string | null };
  inquilino: { id: string; nome: string; cpf_cnpj: string | null; celular: string | null; email: string | null };
};

export default async function ContratoPage({ params }: PageProps<"/contratos/[id]">) {
  const { id } = await params;
  const { supabase, isFinanceiro } = await getSessao();
  const { data: c } = await supabase
    .from("contratos")
    .select("*, imovel:imoveis(id, codigo, endereco, numero, complemento, bairro, cidade, uf), inquilino:pessoas!contratos_inquilino_id_fkey(id, nome, cpf_cnpj, celular, email)")
    .eq("id", id)
    .maybeSingle<Detalhe>();
  if (!c) notFound();

  const [{ data: fiadores }, { data: donos }, { data: lancs }, { data: cobs }, { data: reps }, { data: reajustes }, imoveis, pessoas, padroes] = await Promise.all([
    supabase.from("contrato_fiadores").select("id, pessoa:pessoas(id, nome, cpf_cnpj, celular)").eq("contrato_id", id),
    supabase.from("imovel_proprietarios").select("percentual, pessoa:pessoas(id, nome)").eq("imovel_id", c.imovel_id),
    supabase.from("lancamentos").select("*").eq("contrato_id", id).order("competencia", { ascending: false }).limit(60),
    supabase.from("cobrancas").select("*").eq("contrato_id", id).order("competencia", { ascending: false }).limit(24),
    supabase.from("repasses").select("*, proprietario:pessoas(nome)").eq("contrato_id", id).order("competencia", { ascending: false }).limit(24),
    supabase.from("reajustes").select("*").eq("contrato_id", id).order("data_reajuste", { ascending: false }),
    getImoveisSelect(),
    getPessoas(),
    getConfig(),
  ]);
  const listaFiadores = (fiadores ?? []) as unknown as { id: string; pessoa: { id: string; nome: string; cpf_cnpj: string | null; celular: string | null } }[];
  const listaDonos = (donos ?? []) as unknown as { percentual: number; pessoa: { id: string; nome: string } }[];
  const cobrancas = (cobs ?? []) as Cobranca[];
  const repasses = (reps ?? []) as (Repasse & { proprietario: { nome: string } })[];
  const lancamentos = (lancs ?? []) as Lancamento[];
  const ativo = c.status === "ativo";
  const emAberto = cobrancas.filter((x) => x.status === "aberta" && x.vencimento < hoje());

  return (
    <>
      <Cabecalho
        voltar={{ href: "/contratos", rotulo: "Contratos" }}
        titulo={`Contrato ${c.codigo}`}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor={corStatusContrato[c.status]}>{ROTULOS.statusContrato[c.status]}</Selo>
            {ROTULOS.finalidadeContrato[c.finalidade]} · {data(c.data_inicio)} → {data(c.data_fim)}
            {emAberto.length > 0 && <Selo cor="vermelho">{emAberto.length} cobrança(s) vencida(s)</Selo>}
          </span>
        }
        acoes={
          <>
            {ativo && isFinanceiro && (
              <Janela titulo="Gerar cobrança deste contrato" largura="max-w-md" classeBotao="btn-cobre" botao={<><Receipt size={16} /> Gerar cobrança</>}>
                <FormAcao acao={gerarCobrancaContrato} botao="Gerar" pendente="Gerando…" className="grid gap-4">
                  <input type="hidden" name="contrato_id" value={c.id} />
                  <Campo rotulo="Mês de competência" dica="Inclui aluguel, encargos marcados no contrato e lançamentos pendentes do inquilino.">
                    <input type="month" name="competencia" defaultValue={mesAtual()} required className="campo" />
                  </Campo>
                </FormAcao>
              </Janela>
            )}
            {ativo && isFinanceiro && (
              <Janela titulo="Reajuste do aluguel" largura="max-w-md" classeBotao="btn-secundario" botao={<><TrendingUp size={16} /> Reajustar</>}>
                <FormAcao acao={aplicarReajuste} botao="Aplicar reajuste" pendente="Aplicando…" className="grid gap-4">
                  <input type="hidden" name="contrato_id" value={c.id} />
                  <p className="text-sm text-grafite/70">
                    Aluguel atual: <b>{moeda(c.valor_aluguel)}</b> · índice {ROTULOS.indice[c.indice_reajuste]}. Deixe o percentual vazio para usar o acumulado de 12 meses do índice cadastrado em
                    Reajustes.
                  </p>
                  <Campo rotulo="Percentual (%)">
                    <input name="percentual" inputMode="decimal" placeholder="usar o índice" className="campo" />
                  </Campo>
                  <Campo rotulo="Data do reajuste" dica="Vazio = aniversário do contrato.">
                    <input name="data_reajuste" type="date" className="campo" />
                  </Campo>
                </FormAcao>
              </Janela>
            )}
            <Janela titulo={`Editar contrato ${c.codigo}`} largura="max-w-4xl" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
              <ContratoForm c={c} imoveis={imoveis} pessoas={pessoas} padroes={padroes} />
            </Janela>
            {ativo ? (
              <Janela titulo="Encerrar contrato" largura="max-w-lg" classeBotao="btn-perigo" botao={<><CalendarX2 size={16} /> Encerrar</>}>
                <FormAcao acao={encerrarContrato} botao="Encerrar contrato" classeBotao="btn-perigo" confirmar="Confirma o encerramento do contrato?">
                  <input type="hidden" name="contrato_id" value={c.id} />
                  <Campo rotulo="Tipo">
                    <select name="tipo" className="campo">
                      <option value="encerrado">Encerramento (fim do prazo / acordo)</option>
                      <option value="rescindido">Rescisão</option>
                    </select>
                  </Campo>
                  <Campo rotulo="Data da entrega das chaves">
                    <input name="data_encerramento" type="date" required defaultValue={hoje()} className="campo" />
                  </Campo>
                  <Campo rotulo="Multa rescisória (R$)" dica="Opcional: entra na próxima cobrança do inquilino.">
                    <input name="multa_rescisoria" inputMode="decimal" className="campo" />
                  </Campo>
                  <Campo rotulo="Motivo" className="sm:col-span-2">
                    <textarea name="motivo" rows={2} className="campo" />
                  </Campo>
                </FormAcao>
              </Janela>
            ) : (
              c.status !== "em_elaboracao" && (
                <FormAcao acao={reativarContrato} botao="Reativar" pendente="…" className="flex" classeBotao="btn-secundario" confirmar="Reativar este contrato?">
                  <input type="hidden" name="contrato_id" value={c.id} />
                </FormAcao>
              )
            )}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Secao titulo="Resumo">
            <dl className="grid gap-4 sm:grid-cols-4">
              <Dado rotulo="Imóvel">
                <Link href={`/imoveis/${c.imovel.id}`} className="link">
                  {c.imovel.codigo}
                </Link>{" "}
                {enderecoCurto(c.imovel)}
              </Dado>
              <Dado rotulo="Inquilino">
                <Link href={`/pessoas/${c.inquilino.id}`} className="link">
                  {c.inquilino.nome}
                </Link>
                <span className="block text-xs text-grafite/50">{documento(c.inquilino.cpf_cnpj)}</span>
              </Dado>
              <Dado rotulo="Proprietário(s)">
                {listaDonos.length
                  ? listaDonos.map((d) => (
                      <Link key={d.pessoa.id} href={`/pessoas/${d.pessoa.id}`} className="link block">
                        {d.pessoa.nome} {listaDonos.length > 1 && `(${d.percentual}%)`}
                      </Link>
                    ))
                  : <span className="text-red-700">não cadastrado</span>}
              </Dado>
              <Dado rotulo="Aluguel">
                <span className="text-lg font-medium text-verde-900">{moeda(c.valor_aluguel)}</span>
              </Dado>
              <Dado rotulo="Vencimento">dia {c.dia_vencimento}</Dado>
              <Dado rotulo="Repasse">{c.dia_repasse ? `dia ${c.dia_repasse}` : `${padroes.dias_repasse ?? 5} dias após pagamento`}{c.repasse_garantido && " · garantido"}</Dado>
              <Dado rotulo="Taxa adm. / intermediação">
                {percentual(c.taxa_administracao)} / {percentual(c.taxa_intermediacao)}
              </Dado>
              <Dado rotulo="Multa / juros">
                {percentual(c.multa_atraso)} / {percentual(c.juros_mes)} a.m.
              </Dado>
              <Dado rotulo="Desconto pontualidade">{moeda(c.desconto_pontualidade)}</Dado>
              <Dado rotulo="Reajuste">
                {ROTULOS.indice[c.indice_reajuste]}
                {c.ultimo_reajuste && <span className="block text-xs text-grafite/50">último em {data(c.ultimo_reajuste)}</span>}
              </Dado>
              <Dado rotulo="Na fatura">{[c.cobrar_condominio && "condomínio", c.cobrar_iptu && "IPTU", Number(c.valor_seguro_incendio) > 0 && `seguro ${moeda(c.valor_seguro_incendio)}`].filter(Boolean).join(", ") || "só aluguel"}</Dado>
              <Dado rotulo="Garantia">
                {ROTULOS.garantia[c.garantia]} {c.valor_garantia ? moeda(c.valor_garantia) : ""}
                {c.detalhes_garantia && <span className="block text-xs text-grafite/50">{c.detalhes_garantia}</span>}
              </Dado>
            </dl>
            {c.data_encerramento && (
              <p className="mt-4 rounded-xl bg-fundo p-3 text-sm">
                Encerrado em {data(c.data_encerramento)}. {c.motivo_encerramento}
              </p>
            )}
            {c.observacoes && <p className="mt-4 rounded-xl bg-fundo p-3 text-sm whitespace-pre-line">{c.observacoes}</p>}
          </Secao>

          <Secao
            titulo="Cobranças"
            acoes={
              <Link href={`/cobrancas?contrato=${c.id}&status=todas`} className="link text-sm">
                Ver todas
              </Link>
            }
          >
            {cobrancas.length === 0 ? (
              <p className="text-sm text-grafite/60">Nenhuma cobrança gerada.</p>
            ) : (
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Nº</th>
                    <th>Competência</th>
                    <th>Vencimento</th>
                    <th className="text-right">Valor</th>
                    <th>Pagamento</th>
                    <th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {cobrancas.map((x) => (
                    <tr key={x.id}>
                      <td>
                        <Link href={`/cobrancas/${x.id}`} className="link">
                          {x.numero}
                        </Link>
                      </td>
                      <td>{competencia(x.competencia)}</td>
                      <td className={x.status === "aberta" && x.vencimento < hoje() ? "text-red-700" : ""}>{data(x.vencimento)}</td>
                      <td className="text-right tabular-nums">{moeda(x.valor)}</td>
                      <td>{x.data_pagamento ? `${data(x.data_pagamento)} · ${moeda(x.valor_pago)}` : "—"}</td>
                      <td>
                        <Selo cor={corStatusCobranca[x.status]}>{ROTULOS.statusCobranca[x.status]}</Selo>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Secao>

          <Secao
            titulo="Lançamentos avulsos"
            acoes={
              <Janela titulo="Novo lançamento" largura="max-w-xl" classeBotao="btn-secundario btn-sm" botao={<><Plus size={14} /> Lançar</>}>
                <FormAcao acao={salvarLancamento}>
                  <input type="hidden" name="contrato_id" value={c.id} />
                  <Campo rotulo="Para quem">
                    <select name="destino" className="campo">
                      <option value="inquilino">Inquilino (entra na cobrança)</option>
                      <option value="proprietario">Proprietário (entra no repasse)</option>
                    </select>
                  </Campo>
                  <Campo rotulo="Tipo">
                    <select name="natureza" className="campo">
                      <option value="debito">Débito (cobrar / descontar)</option>
                      <option value="credito">Crédito (abater / devolver)</option>
                    </select>
                  </Campo>
                  <Campo rotulo="Descrição" className="sm:col-span-2">
                    <input name="descricao" required placeholder="Ex.: Conserto do chuveiro, IPTU 2027, diferença de reajuste" className="campo" />
                  </Campo>
                  <Campo rotulo="Valor total (R$)">
                    <input name="valor" inputMode="decimal" required className="campo" />
                  </Campo>
                  <Campo rotulo="Parcelas">
                    <input name="parcelas" inputMode="numeric" defaultValue={1} className="campo" />
                  </Campo>
                  <Campo rotulo="A partir do mês">
                    <input name="competencia" type="month" required defaultValue={mesAtual()} className="campo" />
                  </Campo>
                  <label className="flex items-center gap-2 self-end pb-2 text-sm">
                    <input type="checkbox" name="repassar" defaultChecked className="size-4 accent-verde-900" /> Repassar ao proprietário (débitos do inquilino)
                  </label>
                </FormAcao>
              </Janela>
            }
          >
            {lancamentos.length === 0 ? (
              <p className="text-sm text-grafite/60">Nenhum lançamento. Use para cobrar despesas, IPTU parcelado, descontos ou acertos com o proprietário.</p>
            ) : (
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Mês</th>
                    <th>Descrição</th>
                    <th>Para</th>
                    <th className="text-right">Valor</th>
                    <th>Situação</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {lancamentos.map((l) => (
                    <tr key={l.id}>
                      <td>{competencia(l.competencia)}</td>
                      <td>
                        {l.descricao} {l.parcela && <span className="text-grafite/50">({l.parcela})</span>}
                      </td>
                      <td>{l.destino === "inquilino" ? "Inquilino" : "Proprietário"}</td>
                      <td className={`text-right tabular-nums ${l.natureza === "credito" ? "text-verde-700" : ""}`}>
                        {l.natureza === "credito" ? "−" : ""}
                        {moeda(l.valor)}
                      </td>
                      <td>{l.cobranca_id ? <Selo cor="verde">Na cobrança</Selo> : l.repasse_id ? <Selo cor="verde">No repasse</Selo> : <Selo cor="amarelo">Pendente</Selo>}</td>
                      <td className="text-right">
                        {!l.cobranca_id && !l.repasse_id && (
                          <FormAcao acao={excluirLancamento} botao="Excluir" pendente="…" className="flex justify-end" classeBotao="text-xs text-red-700 hover:underline" confirmar="Excluir este lançamento?">
                            <input type="hidden" name="id" value={l.id} />
                            <input type="hidden" name="contrato_id" value={c.id} />
                          </FormAcao>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Secao>
        </div>

        <div className="space-y-6">
          <Secao
            titulo="Fiadores"
            acoes={
              <Janela titulo="Adicionar fiador" largura="max-w-md" classeBotao="btn-secundario btn-sm" botao={<><Plus size={14} /> Adicionar</>}>
                <FormAcao acao={adicionarFiador} className="grid gap-4">
                  <input type="hidden" name="contrato_id" value={c.id} />
                  <Campo rotulo="Pessoa">
                    <select name="pessoa_id" required className="campo">
                      <option value="">Escolha…</option>
                      {pessoas.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                </FormAcao>
              </Janela>
            }
          >
            {listaFiadores.length === 0 ? (
              <p className="text-sm text-grafite/60">Nenhum fiador.</p>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {listaFiadores.map((f) => (
                  <li key={f.id} className="flex items-center justify-between py-2">
                    <span>
                      <Link href={`/pessoas/${f.pessoa.id}`} className="link">
                        {f.pessoa.nome}
                      </Link>
                      <span className="block text-xs text-grafite/50">{documento(f.pessoa.cpf_cnpj)}</span>
                    </span>
                    <FormAcao acao={removerFiador} botao="Remover" pendente="…" className="flex" classeBotao="text-xs text-red-700 hover:underline" confirmar="Remover este fiador?">
                      <input type="hidden" name="id" value={f.id} />
                      <input type="hidden" name="contrato_id" value={c.id} />
                    </FormAcao>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao titulo="Repasses">
            {repasses.length === 0 ? (
              <p className="text-sm text-grafite/60">Nenhum repasse ainda.</p>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {repasses.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-2 py-2">
                    <Link href={`/repasses/${r.id}`} className="link">
                      {competencia(r.competencia)} · {r.proprietario.nome.split(" ")[0]}
                    </Link>
                    <span className="flex items-center gap-2">
                      {moeda(r.valor_liquido)}
                      <Selo cor={corStatusRepasse[r.status]}>{ROTULOS.statusRepasse[r.status]}</Selo>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao titulo="Histórico de reajustes">
            {(reajustes?.length ?? 0) === 0 ? (
              <p className="text-sm text-grafite/60">Nenhum reajuste aplicado.</p>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {(reajustes as Reajuste[]).map((r) => (
                  <li key={r.id} className="py-2">
                    <span className="font-medium">{data(r.data_reajuste)}</span> · {r.indice} {percentual(r.percentual)}
                    <span className="block text-xs text-grafite/60">
                      {moeda(r.valor_anterior)} → {moeda(r.valor_novo)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Secao>
        </div>
      </div>
    </>
  );
}
