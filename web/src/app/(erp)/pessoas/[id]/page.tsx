import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { BotaoConfirmar, Janela } from "@/components/client";
import { Aviso, Cabecalho, Dado, Secao, Selo, corPapel, corStatusContrato, corStatusRepasse } from "@/components/ui";
import { ROTULOS, competencia, data, documento, enderecoCurto, linkWhatsapp, moeda } from "@/lib/format";
import type { Pessoa } from "@/lib/types";
import { excluirPessoa } from "../actions";
import { PessoaForm } from "../pessoa-form";

export default async function PessoaPage({ params, searchParams }: PageProps<"/pessoas/[id]">) {
  const { id } = await params;
  const { erro } = await searchParams;
  const { supabase } = await getSessao();
  const { data: p } = await supabase.from("pessoas").select("*").eq("id", id).maybeSingle<Pessoa>();
  if (!p) notFound();

  const [{ data: imoveis }, { data: contratos }, { data: fiancas }, { data: repasses }] = await Promise.all([
    supabase.from("imovel_proprietarios").select("percentual, imovel:imoveis(id, codigo, endereco, numero, complemento, bairro, status)").eq("pessoa_id", id),
    supabase.from("contratos").select("id, codigo, status, valor_aluguel, data_inicio, imovel:imoveis(codigo, endereco, numero)").eq("inquilino_id", id).order("data_inicio", { ascending: false }),
    supabase.from("contrato_fiadores").select("contrato:contratos(id, codigo, status, inquilino:pessoas(nome))").eq("pessoa_id", id),
    supabase.from("repasses").select("id, numero, competencia, valor_liquido, status, data_pagamento").eq("proprietario_id", id).order("competencia", { ascending: false }).limit(12),
  ]);
  const zap = linkWhatsapp(p.celular || p.telefone);

  return (
    <>
      <Cabecalho
        voltar={{ href: "/pessoas", rotulo: "Pessoas" }}
        titulo={p.nome}
        subtitulo={
          <span className="flex flex-wrap items-center gap-2">
            {p.papeis.map((x) => (
              <Selo key={x} cor={corPapel[x]}>
                {ROTULOS.papel[x]}
              </Selo>
            ))}
            {!p.ativo && <Selo>Inativo</Selo>}
            <span>{documento(p.cpf_cnpj)}</span>
          </span>
        }
        acoes={
          <>
            <Janela titulo="Editar cadastro" largura="max-w-4xl" classeBotao="btn-secundario" botao={<><Pencil size={16} /> Editar</>}>
              <PessoaForm p={p} />
            </Janela>
            <form action={excluirPessoa}>
              <input type="hidden" name="id" value={p.id} />
              <BotaoConfirmar className="btn-perigo" mensagem={`Excluir ${p.nome}? Só é possível se não houver imóveis, contratos ou repasses ligados.`}>
                <Trash2 size={16} /> Excluir
              </BotaoConfirmar>
            </form>
          </>
        }
      />
      {typeof erro === "string" && <Aviso cor="vermelho">{erro}</Aviso>}

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Secao titulo="Dados cadastrais">
            <dl className="grid gap-4 sm:grid-cols-3">
              <Dado rotulo="E-mail">{p.email}</Dado>
              <Dado rotulo="Celular">
                {p.celular}{" "}
                {zap && (
                  <a href={zap} target="_blank" className="link text-xs">
                    WhatsApp
                  </a>
                )}
              </Dado>
              <Dado rotulo="Telefone">{p.telefone}</Dado>
              <Dado rotulo="RG / IE">{p.rg_ie}</Dado>
              <Dado rotulo="Nascimento">{data(p.data_nascimento)}</Dado>
              <Dado rotulo="Estado civil">{p.estado_civil}</Dado>
              <Dado rotulo="Profissão">{p.profissao}</Dado>
              <Dado rotulo="Nacionalidade">{p.nacionalidade}</Dado>
              <Dado rotulo="Endereço">
                {enderecoCurto(p)} {p.cidade && `— ${p.cidade}/${p.uf ?? ""}`} {p.cep && `· CEP ${p.cep}`}
              </Dado>
            </dl>
            {p.observacoes && <p className="mt-4 rounded-xl bg-fundo p-3 text-sm whitespace-pre-line">{p.observacoes}</p>}
          </Secao>

          {(imoveis?.length ?? 0) > 0 && (
            <Secao titulo="Imóveis (proprietário)">
              <ul className="divide-y divide-black/5 text-sm">
                {imoveis!.map((x) => {
                  const im = x.imovel as unknown as { id: string; codigo: string; status: keyof typeof ROTULOS.statusImovel } & Parameters<typeof enderecoCurto>[0];
                  return (
                    <li key={im!.id} className="flex items-center justify-between gap-3 py-2">
                      <Link href={`/imoveis/${im!.id}`} className="link">
                        {im!.codigo} · {enderecoCurto(im)}
                      </Link>
                      <span className="text-grafite/60">
                        {x.percentual}% · {ROTULOS.statusImovel[im!.status]}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Secao>
          )}

          {(contratos?.length ?? 0) > 0 && (
            <Secao titulo="Contratos (inquilino)">
              <ul className="divide-y divide-black/5 text-sm">
                {contratos!.map((c) => {
                  const im = c.imovel as unknown as { codigo: string; endereco: string; numero: string | null };
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                      <Link href={`/contratos/${c.id}`} className="link">
                        {c.codigo} · {im?.codigo} {enderecoCurto(im)}
                      </Link>
                      <span className="flex items-center gap-2">
                        {moeda(c.valor_aluguel)} <Selo cor={corStatusContrato[c.status as keyof typeof corStatusContrato]}>{ROTULOS.statusContrato[c.status as keyof typeof ROTULOS.statusContrato]}</Selo>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </Secao>
          )}

          {(fiancas?.length ?? 0) > 0 && (
            <Secao titulo="Fiador nos contratos">
              <ul className="divide-y divide-black/5 text-sm">
                {fiancas!.map((f) => {
                  const c = f.contrato as unknown as { id: string; codigo: string; status: string; inquilino: { nome: string } };
                  return (
                    <li key={c.id} className="py-2">
                      <Link href={`/contratos/${c.id}`} className="link">
                        {c.codigo}
                      </Link>{" "}
                      — inquilino {c.inquilino?.nome}
                    </li>
                  );
                })}
              </ul>
            </Secao>
          )}
        </div>

        <div className="space-y-6">
          <Secao titulo="Dados bancários">
            <dl className="grid gap-3">
              <Dado rotulo="Banco">{p.banco}</Dado>
              <Dado rotulo="Agência / conta">{[p.agencia, p.conta].filter(Boolean).join(" / ") || null}</Dado>
              <Dado rotulo="Tipo">{p.tipo_conta}</Dado>
              <Dado rotulo="Chave Pix">{p.chave_pix}</Dado>
              <Dado rotulo="Favorecido">{p.favorecido}</Dado>
            </dl>
          </Secao>
          {(repasses?.length ?? 0) > 0 && (
            <Secao
              titulo="Últimos repasses"
              acoes={
                <Link href={`/relatorios/extrato-proprietario?pessoa=${p.id}`} className="link text-sm">
                  Extrato
                </Link>
              }
            >
              <ul className="divide-y divide-black/5 text-sm">
                {repasses!.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-2">
                    <Link href={`/repasses/${r.id}`} className="link">
                      {competencia(r.competencia)}
                    </Link>
                    <span className="flex items-center gap-2">
                      {moeda(r.valor_liquido)} <Selo cor={corStatusRepasse[r.status as keyof typeof corStatusRepasse]}>{ROTULOS.statusRepasse[r.status as keyof typeof ROTULOS.statusRepasse]}</Selo>
                    </span>
                  </li>
                ))}
              </ul>
            </Secao>
          )}
        </div>
      </div>
    </>
  );
}
