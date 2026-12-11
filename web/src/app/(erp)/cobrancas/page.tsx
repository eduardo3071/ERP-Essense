import Link from "next/link";
import { FilePlus2 } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getContas } from "@/lib/dados";
import { FormAcao, InputAuto, Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Campo, Indicador, Selo, Tabela, Vazio, corStatusCobranca } from "@/components/ui";
import { ROTULOS, competencia, competenciaExtenso, data, enderecoCurto, hoje, mesAtual, moeda } from "@/lib/format";
import type { Cobranca } from "@/lib/types";
import { gerarCobrancas } from "./actions";
import { BaixaForm } from "./baixa-form";

export const metadata = { title: "Cobranças" };

type Linha = Cobranca & {
  contrato: {
    id: string;
    codigo: string;
    inquilino: { nome: string } | null;
    imovel: { codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null } | null;
  };
};

export default async function CobrancasPage({ searchParams }: PageProps<"/cobrancas">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "todas";
  const contrato = typeof sp.contrato === "string" ? sp.contrato : "";
  const vencidas = status === "vencidas";
  const mes = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : contrato || vencidas ? "" : mesAtual();
  const { supabase, isFinanceiro } = await getSessao();

  let consulta = supabase
    .from("cobrancas")
    .select("*, contrato:contratos(id, codigo, inquilino:pessoas!contratos_inquilino_id_fkey(nome), imovel:imoveis(codigo, endereco, numero, complemento, bairro))")
    .order("vencimento")
    .limit(1000);
  if (mes) consulta = consulta.eq("competencia", `${mes}-01`);
  if (contrato) consulta = consulta.eq("contrato_id", contrato);
  if (vencidas) consulta = consulta.eq("status", "aberta").lt("vencimento", hoje());
  else if (status !== "todas") consulta = consulta.eq("status", status);
  const [{ data: dados }, contas] = await Promise.all([consulta, getContas()]);
  const cobrancas = (dados ?? []) as unknown as Linha[];

  const soma = (l: Linha[], campo: "valor" | "valor_pago") => l.reduce((s, c) => s + Number(c[campo] ?? 0), 0);
  const abertas = cobrancas.filter((c) => c.status === "aberta");
  const atrasadas = abertas.filter((c) => c.vencimento < hoje());
  const pagas = cobrancas.filter((c) => c.status === "paga");

  return (
    <>
      <Cabecalho
        titulo="Cobranças"
        subtitulo={mes ? `Competência ${competenciaExtenso(mes)}` : vencidas ? "Todas as cobranças vencidas" : "Filtro por contrato"}
        acoes={
          isFinanceiro && (
            <Janela titulo="Gerar cobranças do mês" largura="max-w-md" botao={<><FilePlus2 size={16} /> Gerar cobranças</>}>
              <FormAcao acao={gerarCobrancas} botao="Gerar" pendente="Gerando…" className="grid gap-4">
                <p className="text-sm text-grafite/70">
                  Cria a cobrança de cada contrato ativo: aluguel (proporcional no 1º mês), condomínio, IPTU e seguro quando marcados no contrato, e os lançamentos pendentes do inquilino. Contratos que já
                  têm cobrança no mês são ignorados.
                </p>
                <Campo rotulo="Mês de competência">
                  <input type="month" name="competencia" required defaultValue={mes || mesAtual()} className="campo" />
                </Campo>
              </FormAcao>
            </Janela>
          )
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Total emitido" valor={moeda(soma(cobrancas.filter((c) => c.status !== "cancelada"), "valor"))} detalhe={`${cobrancas.filter((c) => c.status !== "cancelada").length} cobrança(s)`} />
        <Indicador rotulo="Recebido" valor={moeda(soma(pagas, "valor_pago"))} detalhe={`${pagas.length} paga(s)`} />
        <Indicador rotulo="Em aberto" valor={moeda(soma(abertas, "valor"))} detalhe={`${abertas.length} cobrança(s)`} />
        <Indicador rotulo="Vencidas" valor={moeda(soma(atrasadas, "valor"))} detalhe={`${atrasadas.length} cobrança(s)`} destaque={atrasadas.length ? "vermelho" : undefined} href="/cobrancas?status=vencidas" />
      </div>

      <form className="mb-4 flex flex-wrap items-center gap-2">
        <InputAuto type="month" name="mes" defaultValue={mes} className="campo w-auto" aria-label="Competência" />
        <SelectAuto name="status" defaultValue={status} className="campo w-auto">
          <option value="todas">Todas as situações</option>
          {Object.entries(ROTULOS.statusCobranca).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="vencidas">Vencidas (todos os meses)</option>
        </SelectAuto>
        {contrato && <input type="hidden" name="contrato" value={contrato} />}
        {(contrato || vencidas || mes !== mesAtual()) && (
          <Link href="/cobrancas" className="text-sm text-grafite/60 hover:underline">
            limpar filtros
          </Link>
        )}
      </form>

      {cobrancas.length === 0 ? (
        <Vazio titulo="Nenhuma cobrança" texto={isFinanceiro ? "Use “Gerar cobranças” para criar as faturas do mês dos contratos ativos." : undefined} />
      ) : (
        <Tabela>
          <thead>
            <tr>
              <th>Nº</th>
              <th>Contrato / inquilino</th>
              <th>Imóvel</th>
              <th>Comp.</th>
              <th>Vencimento</th>
              <th className="text-right">Valor</th>
              <th>Situação</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {cobrancas.map((c) => {
              const atrasada = c.status === "aberta" && c.vencimento < hoje();
              return (
                <tr key={c.id}>
                  <td>
                    <Link href={`/cobrancas/${c.id}`} className="link">
                      {c.numero}
                    </Link>
                  </td>
                  <td>
                    <Link href={`/contratos/${c.contrato.id}`} className="link">
                      {c.contrato.codigo}
                    </Link>{" "}
                    {c.contrato.inquilino?.nome}
                  </td>
                  <td className="text-grafite/70">
                    {c.contrato.imovel?.codigo} {enderecoCurto(c.contrato.imovel)}
                  </td>
                  <td>{competencia(c.competencia)}</td>
                  <td className={atrasada ? "font-medium text-red-700" : ""}>{data(c.vencimento)}</td>
                  <td className="text-right tabular-nums">
                    {moeda(c.valor)}
                    {c.status === "paga" && Number(c.valor_pago) !== Number(c.valor) && <span className="block text-xs text-grafite/55">pago {moeda(c.valor_pago)}</span>}
                  </td>
                  <td>
                    <Selo cor={atrasada ? "vermelho" : corStatusCobranca[c.status]}>{atrasada ? "Vencida" : ROTULOS.statusCobranca[c.status]}</Selo>
                  </td>
                  <td className="text-right">
                    {c.status === "aberta" && isFinanceiro && (
                      <Janela titulo={`Baixa da cobrança nº ${c.numero}`} largura="max-w-xl" classeBotao="btn-primario btn-sm" botao="Baixar">
                        <BaixaForm id={c.id} hoje={hoje()} contas={contas} />
                      </Janela>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Tabela>
      )}
    </>
  );
}
