import Link from "next/link";
import { apiSegura } from "@/lib/api";
import { BotaoImprimir } from "@/components/client";
import { Aviso, Cabecalho, Indicador, Vazio } from "@/components/ui";
import { competencia, data, enderecoCurto, hoje, linkWhatsapp, moeda } from "@/lib/format";

export const metadata = { title: "Inadimplência" };

type Linha = {
  id: string;
  numero: number;
  competencia: string;
  vencimento: string;
  valor: string;
  dias_atraso: number;
  multa: string;
  juros: string;
  atualizado: string;
  contrato: {
    id: string;
    codigo: string;
    inquilino: { nome: string; celular: string | null; telefone: string | null; email: string | null };
    imovel: { codigo: string; endereco: string; numero: string | null; bairro: string | null };
  };
};
type Resultado = { cobrancas: Linha[]; total: string; total_atualizado: string; faixas: { faixa: string; valor: string }[] };

export default async function InadimplenciaPage({ searchParams }: PageProps<"/relatorios/inadimplencia">) {
  const sp = await searchParams;
  const dia = typeof sp.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : hoje();
  const { dados, erro } = await apiSegura<Resultado>(`/relatorios/inadimplencia?data=${dia}`);

  return (
    <>
      <Cabecalho voltar={{ href: "/relatorios", rotulo: "Relatórios" }} titulo="Inadimplência" subtitulo={`Posição em ${data(dia)}`} acoes={<BotaoImprimir />} />
      <form className="mb-6 flex items-end gap-2 print:hidden">
        <label>
          <span className="rotulo">Data de referência</span>
          <input type="date" name="data" defaultValue={dia} className="campo" />
        </label>
        <button className="btn-secundario">Atualizar</button>
      </form>
      {erro && <Aviso cor="vermelho">{erro}</Aviso>}
      {dados && (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-6">
            <Indicador rotulo="Valor original" valor={moeda(dados.total)} detalhe={`${dados.cobrancas.length} cobrança(s)`} destaque="vermelho" />
            <Indicador rotulo="Atualizado" valor={moeda(dados.total_atualizado)} detalhe="com multa e juros" destaque="vermelho" />
            {dados.faixas.map((f) => (
              <Indicador key={f.faixa} rotulo={f.faixa} valor={moeda(f.valor)} />
            ))}
          </div>
          {dados.cobrancas.length === 0 ? (
            <Vazio titulo="Nenhuma cobrança vencida" texto="Todos os inquilinos estão em dia nesta data." />
          ) : (
            <div className="card overflow-x-auto">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Inquilino</th>
                    <th>Contrato / imóvel</th>
                    <th>Comp.</th>
                    <th>Vencimento</th>
                    <th className="text-right">Dias</th>
                    <th className="text-right">Original</th>
                    <th className="text-right">Multa + juros</th>
                    <th className="text-right">Atualizado</th>
                    <th className="print:hidden"></th>
                  </tr>
                </thead>
                <tbody>
                  {dados.cobrancas.map((c) => {
                    const zap = linkWhatsapp(
                      c.contrato.inquilino.celular || c.contrato.inquilino.telefone,
                      `Olá, ${c.contrato.inquilino.nome.split(" ")[0]}! Aqui é da Essense Imóveis. Consta em aberto o aluguel de ${competencia(c.competencia)} (vencido em ${data(c.vencimento)}), no valor atualizado de ${moeda(c.atualizado)}. Podemos ajudar com a 2ª via?`,
                    );
                    return (
                      <tr key={c.id}>
                        <td>
                          {c.contrato.inquilino.nome}
                          <span className="block text-xs text-grafite/55">{c.contrato.inquilino.celular || c.contrato.inquilino.telefone || c.contrato.inquilino.email}</span>
                        </td>
                        <td>
                          <Link href={`/contratos/${c.contrato.id}`} className="link">
                            {c.contrato.codigo}
                          </Link>
                          <span className="block text-xs text-grafite/55">{enderecoCurto(c.contrato.imovel)}</span>
                        </td>
                        <td>{competencia(c.competencia)}</td>
                        <td>{data(c.vencimento)}</td>
                        <td className={`text-right tabular-nums ${c.dias_atraso > 30 ? "font-medium text-red-700" : ""}`}>{c.dias_atraso}</td>
                        <td className="text-right tabular-nums">{moeda(c.valor)}</td>
                        <td className="text-right text-red-700 tabular-nums">{moeda(Number(c.multa) + Number(c.juros))}</td>
                        <td className="text-right font-medium tabular-nums">{moeda(c.atualizado)}</td>
                        <td className="text-right whitespace-nowrap print:hidden">
                          <Link href={`/cobrancas/${c.id}`} className="link text-xs">
                            fatura
                          </Link>
                          {zap && (
                            <a href={zap} target="_blank" className="link ml-3 text-xs">
                              WhatsApp
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
