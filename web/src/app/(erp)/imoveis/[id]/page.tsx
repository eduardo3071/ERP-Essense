import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getPessoas } from "@/lib/dados";
import { BotaoConfirmar, FormAcao, Janela } from "@/components/client";
import { Aviso, Cabecalho, Campo, Dado, Secao, Selo, corPrioridade, corStatusChamado, corStatusContrato, corStatusImovel } from "@/components/ui";
import { ROTULOS, data, enderecoCurto, moeda, numero } from "@/lib/format";
import type { Chamado, Contrato, Imovel } from "@/lib/types";
import { excluirImovel, removerProprietario, salvarProprietario } from "../actions";
import { ImovelForm } from "../imovel-form";

export default async function ImovelPage({ params, searchParams }: PageProps<"/imoveis/[id]">) {
  const { id } = await params;
  const { erro } = await searchParams;
  const { supabase } = await getSessao();
  const { data: i } = await supabase.from("imoveis").select("*").eq("id", id).maybeSingle<Imovel>();
  if (!i) notFound();

  const [{ data: donos }, { data: contratos }, { data: chamados }, proprietarios] = await Promise.all([
    supabase.from("imovel_proprietarios").select("id, percentual, pessoa:pessoas(id, nome, cpf_cnpj)").eq("imovel_id", id).order("percentual", { ascending: false }),
    supabase.from("contratos").select("*, inquilino:pessoas(nome)").eq("imovel_id", id).order("data_inicio", { ascending: false }),
    supabase.from("chamados").select("*").eq("imovel_id", id).order("data_abertura", { ascending: false }).limit(10),
    getPessoas(),
  ]);
  const listaDonos = (donos ?? []) as unknown as { id: string; percentual: number; pessoa: { id: string; nome: string; cpf_cnpj: string | null } }[];
  const soma = listaDonos.reduce((s, d) => s + Number(d.percentual), 0);
  const listaContratos = (contratos ?? []) as (Contrato & { inquilino: { nome: string } | null })[];

  return (
    <>
      <Cabecalho
        voltar={{ href: "/imoveis", rotulo: "Imóveis" }}
        titulo={`${i.codigo} · ${enderecoCurto(i)}`}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            <Selo cor={corStatusImovel[i.status]}>{ROTULOS.statusImovel[i.status]}</Selo>
            {i.tipo} · {ROTULOS.finalidadeImovel[i.finalidade]} {i.cidade && `· ${i.cidade}/${i.uf ?? ""}`}
          </span>
        }
        acoes={
          <>
            <Link href={`/contratos?novo=1&imovel=${i.id}`} className="btn-primario">
              <Plus size={16} /> Novo contrato
            </Link>
            <Janela titulo="Editar imóvel" largura="max-w-4xl" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
              <ImovelForm i={i} />
            </Janela>
            <form action={excluirImovel}>
              <input type="hidden" name="id" value={i.id} />
              <BotaoConfirmar className="btn-perigo" mensagem={`Excluir o imóvel ${i.codigo}? Só é possível se não houver contratos.`}>
                <Trash2 size={16} />
              </BotaoConfirmar>
            </form>
          </>
        }
      />
      {typeof erro === "string" && <Aviso cor="vermelho">{erro}</Aviso>}
      {listaDonos.length > 0 && Math.abs(soma - 100) > 0.001 && <Aviso>As partes dos proprietários somam {numero(soma)}%. Ajuste para 100% antes de gerar repasses.</Aviso>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Secao titulo="Dados do imóvel">
            <dl className="grid gap-4 sm:grid-cols-4">
              <Dado rotulo="Aluguel">{moeda(i.valor_aluguel)}</Dado>
              <Dado rotulo="Condomínio">{moeda(i.valor_condominio)}</Dado>
              <Dado rotulo="IPTU mensal">{moeda(i.valor_iptu_mensal)}</Dado>
              <Dado rotulo="Venda">{moeda(i.valor_venda)}</Dado>
              <Dado rotulo="Área">{i.area_m2 ? `${numero(i.area_m2)} m²` : "—"}</Dado>
              <Dado rotulo="Quartos / vagas">{`${i.quartos ?? "—"} / ${i.vagas ?? "—"}`}</Dado>
              <Dado rotulo="Matrícula">{i.matricula}</Dado>
              <Dado rotulo="Inscrição IPTU">{i.inscricao_iptu}</Dado>
              <Dado rotulo="Condomínio">{i.condominio_nome}</Dado>
              <Dado rotulo="CEP">{i.cep}</Dado>
              <Dado rotulo="Taxa adm. sugerida">{i.taxa_administracao != null ? `${numero(i.taxa_administracao)}%` : "—"}</Dado>
            </dl>
            {i.observacoes && <p className="mt-4 rounded-xl bg-fundo p-3 text-sm whitespace-pre-line">{i.observacoes}</p>}
          </Secao>

          <Secao titulo="Contratos de locação">
            {listaContratos.length === 0 ? (
              <p className="text-sm text-grafite/60">Nenhum contrato para este imóvel.</p>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {listaContratos.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <Link href={`/contratos/${c.id}`} className="link">
                      {c.codigo} · {c.inquilino?.nome}
                    </Link>
                    <span className="flex items-center gap-2 text-grafite/70">
                      {data(c.data_inicio)} → {data(c.data_fim)} · {moeda(c.valor_aluguel)}
                      <Selo cor={corStatusContrato[c.status]}>{ROTULOS.statusContrato[c.status]}</Selo>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao
            titulo="Manutenções"
            acoes={
              <Link href={`/manutencoes?imovel=${i.id}`} className="link text-sm">
                Ver todas
              </Link>
            }
          >
            {(chamados?.length ?? 0) === 0 ? (
              <p className="text-sm text-grafite/60">Nenhuma manutenção registrada.</p>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {(chamados as Chamado[]).map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                    <span>
                      #{c.numero} {c.titulo} <span className="text-grafite/50">· {data(c.data_abertura)}</span>
                    </span>
                    <span className="flex gap-1">
                      <Selo cor={corPrioridade[c.prioridade]}>{ROTULOS.prioridade[c.prioridade]}</Selo>
                      <Selo cor={corStatusChamado[c.status]}>{ROTULOS.statusChamado[c.status]}</Selo>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Secao>
        </div>

        <Secao
          titulo="Proprietários"
          className="h-fit"
          acoes={
            <Janela titulo="Proprietário do imóvel" largura="max-w-lg" classeBotao="btn-secundario btn-sm" botao={<><Plus size={14} /> Adicionar</>}>
              <FormAcao acao={salvarProprietario}>
                <input type="hidden" name="imovel_id" value={i.id} />
                <Campo rotulo="Pessoa" className="sm:col-span-2">
                  <select name="pessoa_id" required className="campo">
                    <option value="">Escolha…</option>
                    {proprietarios.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo rotulo="Parte (%)" dica="Se a pessoa já estiver na lista, a parte é atualizada.">
                  <input name="percentual" inputMode="decimal" required defaultValue={String(Math.max(0, 100 - soma) || 100)} className="campo" />
                </Campo>
              </FormAcao>
            </Janela>
          }
        >
          {listaDonos.length === 0 ? (
            <p className="text-sm text-red-700">Nenhum proprietário. Sem ele não é possível gerar repasses.</p>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {listaDonos.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-2 py-2">
                  <Link href={`/pessoas/${d.pessoa.id}`} className="link">
                    {d.pessoa.nome}
                  </Link>
                  <span className="flex items-center gap-2">
                    {numero(d.percentual)}%
                    <FormAcao acao={removerProprietario} botao="Remover" pendente="…" className="flex" classeBotao="text-xs text-red-700 hover:underline" confirmar={`Remover ${d.pessoa.nome} deste imóvel?`}>
                      <input type="hidden" name="id" value={d.id} />
                      <input type="hidden" name="imovel_id" value={i.id} />
                    </FormAcao>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      </div>
    </>
  );
}
