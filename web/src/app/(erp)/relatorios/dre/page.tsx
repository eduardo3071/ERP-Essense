import { apiSegura } from "@/lib/api";
import { getConfig } from "@/lib/dados";
import { BotaoImprimir } from "@/components/client";
import { Aviso, Cabecalho, TimbreImpressao } from "@/components/ui";
import { data, hoje, moeda } from "@/lib/format";

export const metadata = { title: "DRE" };

type Dre = {
  receitas: { categoria: string; valor: string }[];
  despesas: { categoria: string; valor: string }[];
  total_receitas: string;
  total_despesas: string;
  resultado: string;
};

const valida = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

const pctReceita = (v: string, receitas: string) => (Number(receitas) ? `${((Number(v) / Number(receitas)) * 100).toFixed(1)}%` : "");

function Bloco({ titulo, linhas, total, receitas }: { titulo: string; linhas: { categoria: string; valor: string }[]; total: string; receitas: string }) {
  return (
    <>
      <tr className="bg-fundo print:bg-transparent">
        <td className="font-medium text-verde-900">{titulo}</td>
        <td className="text-right font-medium text-verde-900 tabular-nums">{moeda(total)}</td>
        <td className="text-right text-grafite/50 tabular-nums">{pctReceita(total, receitas)}</td>
      </tr>
      {linhas.map((l) => (
        <tr key={l.categoria}>
          <td className="pl-8">{l.categoria}</td>
          <td className="text-right tabular-nums">{moeda(l.valor)}</td>
          <td className="text-right text-grafite/50 tabular-nums">{pctReceita(l.valor, receitas)}</td>
        </tr>
      ))}
      {linhas.length === 0 && (
        <tr>
          <td className="pl-8 text-grafite/50" colSpan={3}>
            Nenhum lançamento.
          </td>
        </tr>
      )}
    </>
  );
}

export default async function DrePage({ searchParams }: PageProps<"/relatorios/dre">) {
  const sp = await searchParams;
  const fim = valida(sp.fim) ? (sp.fim as string) : hoje();
  const inicio = valida(sp.inicio) ? (sp.inicio as string) : `${fim.slice(0, 4)}-01-01`;
  const [{ dados, erro }, empresa] = await Promise.all([apiSegura<Dre>(`/relatorios/dre?inicio=${inicio}&fim=${fim}`), getConfig()]);

  return (
    <>
      <Cabecalho voltar={{ href: "/relatorios", rotulo: "Relatórios" }} titulo="DRE da imobiliária" subtitulo="Regime de caixa: valores efetivamente recebidos e pagos no período" acoes={<BotaoImprimir />} />
      <form className="mb-6 flex flex-wrap items-end gap-2 print:hidden">
        <label>
          <span className="rotulo">De</span>
          <input type="date" name="inicio" defaultValue={inicio} className="campo" />
        </label>
        <label>
          <span className="rotulo">Até</span>
          <input type="date" name="fim" defaultValue={fim} className="campo" />
        </label>
        <button className="btn-secundario">Atualizar</button>
      </form>
      {erro && <Aviso cor="vermelho">{erro}</Aviso>}
      {dados && (
        <article className="card max-w-3xl p-6 print:border-0 print:shadow-none">
          <div className="hidden print:block">
            <TimbreImpressao empresa={empresa} />
          </div>
          <h2 className="mb-4 font-medium text-verde-900">
            Período: {data(inicio)} a {data(fim)}
          </h2>
          <table className="tabela">
            <thead>
              <tr>
                <th>Conta</th>
                <th className="text-right">Valor</th>
                <th className="text-right">% receita</th>
              </tr>
            </thead>
            <tbody>
              <Bloco titulo="Receitas" linhas={dados.receitas} total={dados.total_receitas} receitas={dados.total_receitas} />
              <Bloco titulo="(−) Despesas" linhas={dados.despesas} total={dados.total_despesas} receitas={dados.total_receitas} />
            </tbody>
            <tfoot>
              <tr>
                <td className="px-4 py-3 text-lg font-medium">Resultado</td>
                <td className={`px-4 py-3 text-right text-lg font-medium tabular-nums ${Number(dados.resultado) < 0 ? "text-red-700" : "text-verde-900"}`}>{moeda(dados.resultado)}</td>
                <td className="px-4 py-3 text-right text-grafite/50 tabular-nums">
                  {pctReceita(dados.resultado, dados.total_receitas)}
                </td>
              </tr>
            </tfoot>
          </table>
          <p className="mt-4 text-xs text-grafite/50">Aluguéis recebidos de inquilinos e repassados a proprietários são valores de terceiros e não entram no resultado.</p>
        </article>
      )}
    </>
  );
}
