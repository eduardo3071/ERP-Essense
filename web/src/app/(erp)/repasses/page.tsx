import Link from "next/link";
import { HandCoins } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getContas } from "@/lib/dados";
import { FormAcao, InputAuto, Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Campo, Indicador, Selo, Vazio, corStatusRepasse } from "@/components/ui";
import { ROTULOS, competencia, data, hoje, moeda } from "@/lib/format";
import type { Repasse } from "@/lib/types";
import { gerarRepasses, pagarVarios } from "./actions";

export const metadata = { title: "Repasses" };

type Linha = Repasse & {
  proprietario: { id: string; nome: string; banco: string | null; chave_pix: string | null };
  contrato: { id: string; codigo: string } | null;
};

export default async function RepassesPage({ searchParams }: PageProps<"/repasses">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "pendente";
  const mes = typeof sp.mes === "string" && /^\d{4}-\d{2}$/.test(sp.mes) ? sp.mes : "";
  const { supabase, isFinanceiro } = await getSessao();

  let consulta = supabase
    .from("repasses")
    .select("*, proprietario:pessoas(id, nome, banco, chave_pix), contrato:contratos(id, codigo)")
    .order("data_prevista")
    .limit(1000);
  if (status !== "todos") consulta = consulta.eq("status", status);
  if (mes) consulta = consulta.eq("competencia", `${mes}-01`);
  const [{ data: dados }, { count: aguardando }, contas] = await Promise.all([
    consulta,
    supabase.from("cobrancas").select("id", { count: "exact", head: true }).eq("status", "paga").eq("repasse_gerado", false),
    getContas(),
  ]);
  const repasses = (dados ?? []) as unknown as Linha[];
  const soma = (campo: keyof Repasse) => repasses.reduce((s, r) => s + Number(r[campo] ?? 0), 0);
  const pendentes = repasses.filter((r) => r.status === "pendente");

  const tabela = (
    <div className="card overflow-x-auto">
      <table className="tabela">
        <thead>
          <tr>
            <th></th>
            <th>Nº</th>
            <th>Proprietário</th>
            <th>Contrato</th>
            <th>Comp.</th>
            <th className="text-right">Bruto</th>
            <th className="text-right">Taxas</th>
            <th className="text-right">Deduções</th>
            <th className="text-right">Líquido</th>
            <th>Previsto / pago</th>
            <th>Situação</th>
          </tr>
        </thead>
        <tbody>
          {repasses.map((r) => (
            <tr key={r.id}>
              <td>{r.status === "pendente" && isFinanceiro && <input type="checkbox" name="ids" value={r.id} className="size-4 accent-verde-900" aria-label={`Marcar repasse ${r.numero}`} />}</td>
              <td>
                <Link href={`/repasses/${r.id}`} className="link">
                  {r.numero}
                </Link>
              </td>
              <td>
                <Link href={`/pessoas/${r.proprietario.id}`} className="hover:underline">
                  {r.proprietario.nome}
                </Link>
                {Number(r.percentual) < 100 && <span className="text-xs text-grafite/50"> ({Number(r.percentual)}%)</span>}
                <span className="block text-xs text-grafite/50">{r.proprietario.chave_pix ? `Pix ${r.proprietario.chave_pix}` : r.proprietario.banco ?? "sem dados bancários"}</span>
              </td>
              <td>{r.contrato?.codigo}</td>
              <td>{competencia(r.competencia)}</td>
              <td className="text-right tabular-nums">{moeda(r.valor_bruto)}</td>
              <td className="text-right text-cobre-600 tabular-nums">{moeda(Number(r.taxa_administracao) + Number(r.taxa_intermediacao))}</td>
              <td className="text-right tabular-nums">{moeda(Number(r.deducoes) - Number(r.creditos))}</td>
              <td className="text-right font-medium tabular-nums">{moeda(r.valor_liquido)}</td>
              <td className={r.status === "pendente" && r.data_prevista && r.data_prevista < hoje() ? "text-red-700" : ""}>{data(r.data_pagamento ?? r.data_prevista)}</td>
              <td>
                <Selo cor={corStatusRepasse[r.status]}>{ROTULOS.statusRepasse[r.status]}</Selo>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      <Cabecalho
        titulo="Repasses aos proprietários"
        subtitulo="Aluguel recebido, menos a taxa de administração e as despesas do proprietário"
        acoes={
          isFinanceiro && (
            <Janela titulo="Gerar repasses" largura="max-w-md" botao={<><HandCoins size={16} /> Gerar repasses</>}>
              <FormAcao acao={gerarRepasses} botao="Gerar" pendente="Gerando…" className="grid gap-4">
                <p className="text-sm text-grafite/70">
                  Calcula o repasse de cada cobrança paga que ainda não foi repassada ({aguardando ?? 0} agora), dividindo entre os proprietários do imóvel conforme a parte de cada um.
                </p>
                <Campo rotulo="Só da competência (opcional)">
                  <input type="month" name="competencia" className="campo" />
                </Campo>
              </FormAcao>
            </Janela>
          )
        }
      />

      {(aguardando ?? 0) > 0 && (
        <div className="mb-6 rounded-2xl border border-cobre/40 bg-cobre-100/50 px-4 py-3 text-sm">
          <b>{aguardando}</b> cobrança(s) paga(s) aguardando geração de repasse.
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Indicador rotulo="Bruto recebido" valor={moeda(soma("valor_bruto"))} detalhe={`${repasses.length} repasse(s) no filtro`} />
        <Indicador rotulo="Taxas retidas" valor={moeda(soma("taxa_administracao") + soma("taxa_intermediacao"))} detalhe="administração + intermediação" destaque="cobre" />
        <Indicador rotulo="Deduções" valor={moeda(soma("deducoes"))} detalhe="despesas do proprietário" />
        <Indicador rotulo="Líquido" valor={moeda(soma("valor_liquido"))} detalhe={`${pendentes.length} pendente(s)`} />
      </div>

      <form className="mb-4 flex flex-wrap items-center gap-2">
        <SelectAuto name="status" defaultValue={status} className="campo w-auto">
          {Object.entries(ROTULOS.statusRepasse).map(([k, v]) => (
            <option key={k} value={k}>
              {v}s
            </option>
          ))}
          <option value="todos">Todos</option>
        </SelectAuto>
        <InputAuto type="month" name="mes" defaultValue={mes} className="campo w-auto" aria-label="Competência" />
        {mes && (
          <Link href={`/repasses?status=${status}`} className="text-sm text-grafite/60 hover:underline">
            todas as competências
          </Link>
        )}
      </form>

      {repasses.length === 0 ? (
        <Vazio titulo="Nenhum repasse" texto="Os repasses são gerados a partir das cobranças pagas." />
      ) : (
        isFinanceiro && pendentes.length > 0 ? (
          <FormAcao acao={pagarVarios} botao="Pagar repasses marcados" pendente="Pagando…" className="space-y-4" confirmar="Registrar o pagamento dos repasses marcados?">
            {tabela}
            <div className="flex flex-wrap items-end gap-3">
              <Campo rotulo="Data do pagamento">
                <input type="date" name="data_pagamento" required defaultValue={hoje()} className="campo" />
              </Campo>
              <Campo rotulo="Conta de saída">
                <select name="conta_id" className="campo">
                  {contas.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome}
                    </option>
                  ))}
                </select>
              </Campo>
            </div>
          </FormAcao>
        ) : (
          tabela
        )
      )}
    </>
  );
}
