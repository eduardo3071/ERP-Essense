import Link from "next/link";
import { getSessao } from "@/lib/auth";
import { apiSegura } from "@/lib/api";
import { FormAcao, InputAuto, Janela } from "@/components/client";
import { Aviso, Cabecalho, Campo, Secao, Selo, Vazio } from "@/components/ui";
import { ROTULOS, competencia, competenciaExtenso, data, enderecoCurto, mesAtual, moeda, percentual, somarMes } from "@/lib/format";
import { aplicarReajuste } from "../contratos/actions";
import { importarIndices, salvarIndice } from "./actions";

export const metadata = { title: "Reajustes" };

type Pendente = {
  id: string;
  codigo: string;
  indice: string;
  data_reajuste: string;
  valor_atual: number;
  percentual: string | null;
  valor_novo: string | null;
  aviso: string | null;
  atrasado: boolean;
  inquilino: { nome: string };
  imovel: { codigo: string; endereco: string; numero: string | null };
};

const INDICES = ["IGPM", "IPCA", "INPC", "IVAR"] as const;

export default async function ReajustesPage({ searchParams }: PageProps<"/reajustes">) {
  const sp = await searchParams;
  const mes = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : mesAtual();
  const { supabase, isFinanceiro } = await getSessao();
  const inicioTabela = `${somarMes(mesAtual(), -17)}-01`;
  const [{ dados: pendentes, erro }, { data: indices }] = await Promise.all([
    apiSegura<Pendente[]>(`/reajustes/pendentes?competencia=${mes}`),
    supabase.from("indices").select("indice, competencia, percentual").gte("competencia", inicioTabela).order("competencia", { ascending: false }),
  ]);
  const meses = Array.from({ length: 18 }, (_, k) => somarMes(mesAtual(), -k));
  const valor = (ind: string, m: string) => indices?.find((i) => i.indice === ind && i.competencia.startsWith(m))?.percentual;

  return (
    <>
      <Cabecalho titulo="Reajustes" subtitulo="Contratos com aniversário de reajuste e tabela de índices" />
      {erro && <Aviso cor="vermelho">{erro}</Aviso>}

      <Secao
        titulo={`Reajustes até ${competenciaExtenso(mes)}`}
        className="mb-6"
        acoes={
          <form>
            <InputAuto type="month" name="mes" defaultValue={mes} className="campo w-auto py-1.5" aria-label="Mês" />
          </form>
        }
      >
        {!pendentes || pendentes.length === 0 ? (
          <Vazio titulo="Nenhum reajuste pendente" texto="Contratos aparecem aqui no mês em que completam 12 meses do início ou do último reajuste." />
        ) : (
          <div className="overflow-x-auto">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Contrato</th>
                  <th>Inquilino / imóvel</th>
                  <th>Data</th>
                  <th>Índice</th>
                  <th className="text-right">Atual</th>
                  <th className="text-right">Acumulado 12m</th>
                  <th className="text-right">Novo aluguel</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {pendentes.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link href={`/contratos/${p.id}`} className="link">
                        {p.codigo}
                      </Link>
                    </td>
                    <td>
                      {p.inquilino?.nome}
                      <span className="block text-xs text-grafite/55">
                        {p.imovel?.codigo} {enderecoCurto(p.imovel)}
                      </span>
                    </td>
                    <td className={p.atrasado ? "text-red-700" : ""}>
                      {data(p.data_reajuste)} {p.atrasado && <Selo cor="vermelho">atrasado</Selo>}
                    </td>
                    <td>{ROTULOS.indice[p.indice as keyof typeof ROTULOS.indice] ?? p.indice}</td>
                    <td className="text-right tabular-nums">{moeda(p.valor_atual)}</td>
                    <td className="text-right tabular-nums">{p.percentual ? percentual(p.percentual) : <span className="text-xs text-amber-700">{p.aviso}</span>}</td>
                    <td className="text-right font-medium tabular-nums">{p.valor_novo ? moeda(p.valor_novo) : "—"}</td>
                    <td className="text-right">
                      {isFinanceiro && (
                        <Janela titulo={`Reajustar ${p.codigo}`} largura="max-w-md" classeBotao="btn-primario btn-sm" botao="Aplicar">
                          <FormAcao acao={aplicarReajuste} botao="Aplicar reajuste" className="grid gap-4">
                            <input type="hidden" name="contrato_id" value={p.id} />
                            <p className="text-sm text-grafite/70">
                              {moeda(p.valor_atual)} {p.valor_novo && <>→ <b>{moeda(p.valor_novo)}</b></>}
                            </p>
                            <Campo rotulo="Percentual (%)" dica={p.percentual ? "Já preenchido com o acumulado do índice; altere se houver acordo diferente." : "Informe o percentual combinado."}>
                              <input name="percentual" inputMode="decimal" required defaultValue={p.percentual?.replace(".", ",") ?? ""} className="campo" />
                            </Campo>
                            <Campo rotulo="Data do reajuste">
                              <input name="data_reajuste" type="date" defaultValue={p.data_reajuste} className="campo" />
                            </Campo>
                          </FormAcao>
                        </Janela>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      <Secao
        titulo="Tabela de índices (variação mensal %)"
        acoes={
          isFinanceiro && (
            <>
              <Janela titulo="Lançar índice do mês" largura="max-w-md" classeBotao="btn-secundario btn-sm" botao="Lançar mês">
                <FormAcao acao={salvarIndice}>
                  <Campo rotulo="Índice">
                    <select name="indice" className="campo">
                      {INDICES.map((i) => (
                        <option key={i} value={i}>
                          {ROTULOS.indice[i]}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Mês">
                    <input type="month" name="competencia" required defaultValue={somarMes(mesAtual(), -1)} className="campo" />
                  </Campo>
                  <Campo rotulo="Variação no mês (%)" className="sm:col-span-2" dica="Ex.: 0,52 ou -0,13">
                    <input name="percentual" inputMode="decimal" required className="campo" />
                  </Campo>
                </FormAcao>
              </Janela>
              <Janela titulo="Colar vários meses" largura="max-w-lg" classeBotao="btn-secundario btn-sm" botao="Colar série">
                <FormAcao acao={importarIndices} className="grid gap-4">
                  <Campo rotulo="Índice">
                    <select name="indice" className="campo">
                      {INDICES.map((i) => (
                        <option key={i} value={i}>
                          {ROTULOS.indice[i]}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Um mês por linha: MM/AAAA;variação" dica="Copie da tabela da FGV/IBGE. Meses já lançados são atualizados.">
                    <textarea name="texto" rows={8} required placeholder={"01/2026;0,27\n02/2026;0,52\n03/2026;-0,13"} className="campo font-mono" />
                  </Campo>
                </FormAcao>
              </Janela>
            </>
          )
        }
      >
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Mês</th>
                {INDICES.map((i) => (
                  <th key={i} className="text-right">
                    {i}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {meses.map((m) => (
                <tr key={m}>
                  <td>{competencia(m)}</td>
                  {INDICES.map((i) => {
                    const v = valor(i, m);
                    return (
                      <td key={i} className={`text-right tabular-nums ${v == null ? "text-grafite/30" : Number(v) < 0 ? "text-red-700" : ""}`}>
                        {v == null ? "—" : percentual(v)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Secao>
    </>
  );
}
