import Link from "next/link";
import { getSessao } from "@/lib/auth";
import { apiSegura } from "@/lib/api";
import { Aviso, Cabecalho, Indicador, Secao, Selo, corPrioridade } from "@/components/ui";
import { ROTULOS, data, enderecoCurto, hoje, moeda, moedaCompacta, somarDias } from "@/lib/format";

export const metadata = { title: "Painel" };

type Painel = {
  contratos_ativos: number;
  carteira_mensal: string;
  cobrancas_abertas: number;
  valor_aberto: string;
  cobrancas_vencidas: number;
  valor_vencido: string;
  recebido_mes: string;
  repasses_pendentes: number;
  valor_repasses_pendentes: string;
  receita_taxas_mes: string;
};

export default async function PainelPage() {
  const { supabase, profile } = await getSessao();
  const em7dias = somarDias(hoje(), 7);
  const em60dias = somarDias(hoje(), 60);

  const [{ dados: p, erro }, { data: vencendo }, { data: repasses }, { data: chamados }, { data: terminando }, { count: imoveisLivres }] = await Promise.all([
    apiSegura<Painel>("/relatorios/painel"),
    supabase
      .from("cobrancas")
      .select("id, numero, vencimento, valor, contrato:contratos(codigo, inquilino:pessoas!contratos_inquilino_id_fkey(nome))")
      .eq("status", "aberta")
      .gte("vencimento", hoje())
      .lte("vencimento", em7dias)
      .order("vencimento")
      .limit(8),
    supabase.from("repasses").select("id, numero, data_prevista, valor_liquido, proprietario:pessoas(nome)").eq("status", "pendente").order("data_prevista").limit(8),
    supabase.from("chamados").select("id, numero, titulo, prioridade, imovel:imoveis(codigo)").in("status", ["aberto", "em_andamento"]).order("data_abertura").limit(6),
    supabase
      .from("contratos")
      .select("id, codigo, data_fim, inquilino:pessoas!contratos_inquilino_id_fkey(nome), imovel:imoveis(endereco, numero, complemento, bairro)")
      .eq("status", "ativo")
      .lte("data_fim", em60dias)
      .order("data_fim")
      .limit(6),
    supabase.from("imoveis").select("id", { count: "exact", head: true }).eq("status", "disponivel"),
  ]);
  type Rel<T> = T | null;
  const primeiroNome = profile.nome.split(" ")[0];

  return (
    <>
      <Cabecalho titulo={`Olá, ${primeiroNome}!`} subtitulo={`Resumo da administração em ${data(hoje())}`} />
      {erro && (
        <Aviso cor="vermelho">
          {erro} Os números financeiros do painel vêm da API em Python (pasta <code>api/</code>).
        </Aviso>
      )}

      {p && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Indicador rotulo="Contratos ativos" valor={p.contratos_ativos} detalhe={`Carteira de ${moeda(p.carteira_mensal)}/mês · ${imoveisLivres ?? 0} imóvel(is) disponível(is)`} href="/contratos" />
          <Indicador rotulo="Recebido no mês" valor={moedaCompacta(p.recebido_mes)} detalhe={`Taxas da imobiliária: ${moeda(p.receita_taxas_mes)}`} href="/cobrancas?status=paga" destaque="cobre" />
          <Indicador rotulo="Inadimplência" valor={moedaCompacta(p.valor_vencido)} detalhe={`${p.cobrancas_vencidas} cobrança(s) vencida(s)`} href="/relatorios/inadimplencia" destaque={p.cobrancas_vencidas ? "vermelho" : undefined} />
          <Indicador rotulo="Repasses pendentes" valor={moedaCompacta(p.valor_repasses_pendentes)} detalhe={`${p.repasses_pendentes} repasse(s) a pagar`} href="/repasses" />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        <Secao
          titulo="Vencimentos dos próximos 7 dias"
          acoes={
            <Link href="/cobrancas" className="link text-sm">
              Cobranças
            </Link>
          }
        >
          {!vencendo?.length ? (
            <p className="text-sm text-grafite/60">Nenhuma cobrança vencendo nos próximos dias.</p>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {vencendo.map((c) => {
                const ct = c.contrato as unknown as Rel<{ codigo: string; inquilino: { nome: string } }>;
                return (
                  <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/cobrancas/${c.id}`} className="link">
                      {ct?.inquilino?.nome} <span className="font-normal text-grafite/50">· {ct?.codigo}</span>
                    </Link>
                    <span className="tabular-nums">
                      {data(c.vencimento)} · {moeda(c.valor)}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>

        <Secao
          titulo="Repasses a pagar"
          acoes={
            <Link href="/repasses" className="link text-sm">
              Repasses
            </Link>
          }
        >
          {!repasses?.length ? (
            <p className="text-sm text-grafite/60">Nenhum repasse pendente.</p>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {repasses.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/repasses/${r.id}`} className="link">
                    {(r.proprietario as unknown as Rel<{ nome: string }>)?.nome}
                  </Link>
                  <span className={`tabular-nums ${r.data_prevista && r.data_prevista < hoje() ? "text-red-700" : ""}`}>
                    {data(r.data_prevista)} · {moeda(r.valor_liquido)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Secao>

        <Secao
          titulo="Contratos terminando (60 dias)"
          acoes={
            <Link href="/contratos" className="link text-sm">
              Contratos
            </Link>
          }
        >
          {!terminando?.length ? (
            <p className="text-sm text-grafite/60">Nenhum contrato terminando em breve.</p>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {terminando.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <Link href={`/contratos/${c.id}`} className="link">
                    {c.codigo} · {(c.inquilino as unknown as Rel<{ nome: string }>)?.nome}
                    <span className="block text-xs font-normal text-grafite/50">{enderecoCurto(c.imovel as unknown as Parameters<typeof enderecoCurto>[0])}</span>
                  </Link>
                  <Selo cor={c.data_fim! < hoje() ? "vermelho" : "amarelo"}>{data(c.data_fim)}</Selo>
                </li>
              ))}
            </ul>
          )}
        </Secao>

        <Secao
          titulo="Manutenções em aberto"
          acoes={
            <Link href="/manutencoes" className="link text-sm">
              Manutenções
            </Link>
          }
        >
          {!chamados?.length ? (
            <p className="text-sm text-grafite/60">Nenhuma manutenção em aberto.</p>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {chamados.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    #{c.numero} {c.titulo} <span className="text-grafite/50">· {(c.imovel as unknown as Rel<{ codigo: string }>)?.codigo}</span>
                  </span>
                  <Selo cor={corPrioridade[c.prioridade as keyof typeof corPrioridade]}>{ROTULOS.prioridade[c.prioridade as keyof typeof ROTULOS.prioridade]}</Selo>
                </li>
              ))}
            </ul>
          )}
        </Secao>
      </div>
    </>
  );
}
