import { apiSegura } from "@/lib/api";
import { BotaoImprimir } from "@/components/client";
import { Aviso, Cabecalho, Vazio } from "@/components/ui";
import { competencia, mesAtual, moeda, somarMes, ultimoDiaMes } from "@/lib/format";

export const metadata = { title: "Fluxo de caixa" };

type Mes = {
  mes: string;
  entradas: string;
  saidas: string;
  entradas_previstas: string;
  saidas_previstas: string;
  saldo: string;
  saldo_previsto: string;
};

const valido = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}$/.test(v);

export default async function FluxoCaixaPage({ searchParams }: PageProps<"/relatorios/fluxo-caixa">) {
  const sp = await searchParams;
  const de = valido(sp.de) ? (sp.de as string) : somarMes(mesAtual(), -5);
  const ate = valido(sp.ate) ? (sp.ate as string) : somarMes(mesAtual(), 3);
  const { dados, erro } = await apiSegura<Mes[]>(`/relatorios/fluxo-caixa?inicio=${de}-01&fim=${ultimoDiaMes(ate)}`);
  const maior = Math.max(1, ...(dados ?? []).flatMap((m) => [Number(m.entradas) + Number(m.entradas_previstas), Number(m.saidas) + Number(m.saidas_previstas)]));

  return (
    <>
      <Cabecalho
        voltar={{ href: "/relatorios", rotulo: "Relatórios" }}
        titulo="Fluxo de caixa"
        subtitulo="Realizado (pago/recebido) e previsto (cobranças, repasses e contas em aberto)"
        acoes={<BotaoImprimir />}
      />
      <form className="mb-6 flex flex-wrap items-end gap-2 print:hidden">
        <label>
          <span className="rotulo">De</span>
          <input type="month" name="de" defaultValue={de} className="campo" />
        </label>
        <label>
          <span className="rotulo">Até</span>
          <input type="month" name="ate" defaultValue={ate} className="campo" />
        </label>
        <button className="btn-secundario">Atualizar</button>
      </form>
      {erro && <Aviso cor="vermelho">{erro}</Aviso>}
      {dados && dados.length === 0 && <Vazio titulo="Sem movimentação no período" />}
      {dados && dados.length > 0 && (
        <div className="card overflow-x-auto p-2">
          <table className="tabela">
            <thead>
              <tr>
                <th>Mês</th>
                <th className="text-right">Entradas</th>
                <th className="text-right">Saídas</th>
                <th className="text-right">Saldo realizado</th>
                <th className="text-right">A receber</th>
                <th className="text-right">A pagar</th>
                <th className="w-56">Volume</th>
              </tr>
            </thead>
            <tbody>
              {dados.map((m) => {
                const ent = Number(m.entradas) + Number(m.entradas_previstas);
                const sai = Number(m.saidas) + Number(m.saidas_previstas);
                return (
                  <tr key={m.mes}>
                    <td className="font-medium">{competencia(m.mes)}</td>
                    <td className="text-right text-verde-700 tabular-nums">{moeda(m.entradas)}</td>
                    <td className="text-right text-red-700 tabular-nums">{moeda(m.saidas)}</td>
                    <td className={`text-right font-medium tabular-nums ${Number(m.saldo) < 0 ? "text-red-700" : ""}`}>{moeda(m.saldo)}</td>
                    <td className="text-right text-grafite/70 tabular-nums">{moeda(m.entradas_previstas)}</td>
                    <td className="text-right text-grafite/70 tabular-nums">{moeda(m.saidas_previstas)}</td>
                    <td>
                      <div className="space-y-1" aria-hidden>
                        <div className="flex h-2 overflow-hidden rounded-full bg-nevoa/60">
                          <div className="bg-verde-700" style={{ width: `${(Number(m.entradas) / maior) * 100}%` }} />
                          <div className="bg-verde-700/35" style={{ width: `${(Number(m.entradas_previstas) / maior) * 100}%` }} />
                        </div>
                        <div className="flex h-2 overflow-hidden rounded-full bg-nevoa/60">
                          <div className="bg-cobre" style={{ width: `${(Number(m.saidas) / maior) * 100}%` }} />
                          <div className="bg-cobre/35" style={{ width: `${(Number(m.saidas_previstas) / maior) * 100}%` }} />
                        </div>
                      </div>
                      <span className="sr-only">
                        Entradas {moeda(ent)}, saídas {moeda(sai)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="px-4 py-3 text-xs text-grafite/55">
            <span className="mr-1 inline-block size-2 rounded-full bg-verde-700" /> entradas <span className="mr-1 ml-4 inline-block size-2 rounded-full bg-cobre" /> saídas · tom claro = previsto. Inclui
            valores de terceiros (aluguéis e repasses), que passam pelo caixa.
          </p>
        </div>
      )}
    </>
  );
}
