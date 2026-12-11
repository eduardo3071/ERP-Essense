import Link from "next/link";
import { ArrowLeftRight, Plus } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { FormAcao, Janela } from "@/components/client";
import { Cabecalho, Campo, Indicador, Selo, Tabela } from "@/components/ui";
import { ROTULOS, data, hoje, moeda } from "@/lib/format";
import type { ContaBancaria } from "@/lib/types";
import { salvarConta, transferir } from "../actions";

export const metadata = { title: "Contas bancárias" };

type Saldo = ContaBancaria & { saldo: number };

function ContaForm({ c }: { c?: ContaBancaria }) {
  return (
    <FormAcao acao={salvarConta}>
      {c && <input type="hidden" name="id" value={c.id} />}
      <Campo rotulo="Nome" className="sm:col-span-2">
        <input name="nome" required defaultValue={c?.nome} placeholder="Ex.: Itaú — conta movimento" className="campo" />
      </Campo>
      <Campo rotulo="Tipo">
        <select name="tipo" defaultValue={c?.tipo ?? "corrente"} className="campo">
          {Object.entries(ROTULOS.tipoConta).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Banco">
        <input name="banco" defaultValue={c?.banco ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Agência">
        <input name="agencia" defaultValue={c?.agencia ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Conta">
        <input name="conta" defaultValue={c?.conta ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Saldo inicial (R$)">
        <input name="saldo_inicial" inputMode="decimal" defaultValue={c ? String(c.saldo_inicial).replace(".", ",") : "0"} className="campo" />
      </Campo>
      <Campo rotulo="Data do saldo inicial" dica="Movimentos antes desta data não entram no saldo.">
        <input name="data_saldo_inicial" type="date" defaultValue={c?.data_saldo_inicial ?? hoje()} className="campo" />
      </Campo>
      {c && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="hidden" name="ativa" value="off" />
          <input type="checkbox" name="ativa" value="on" defaultChecked={c.ativa} className="size-4 accent-verde-900" /> Conta ativa
        </label>
      )}
    </FormAcao>
  );
}

export default async function ContasPage() {
  const { supabase, isFinanceiro } = await getSessao();
  const { data: dados } = await supabase.from("saldos_contas").select("*").order("nome");
  const contas = (dados ?? []) as Saldo[];
  const ativas = contas.filter((c) => c.ativa);
  const total = ativas.reduce((s, c) => s + Number(c.saldo), 0);

  return (
    <>
      <Cabecalho
        voltar={{ href: "/financeiro", rotulo: "Financeiro" }}
        titulo="Contas bancárias"
        subtitulo="Saldo = saldo inicial + entradas − saídas registradas no ERP"
        acoes={
          isFinanceiro && (
            <>
              <Janela titulo="Transferência entre contas" largura="max-w-lg" classeBotao="btn-secundario" botao={<><ArrowLeftRight size={16} /> Transferir</>}>
                <FormAcao acao={transferir} botao="Transferir">
                  <Campo rotulo="De">
                    <select name="de" required className="campo">
                      {ativas.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Para">
                    <select name="para" required className="campo">
                      {ativas.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </Campo>
                  <Campo rotulo="Valor (R$)">
                    <input name="valor" inputMode="decimal" required className="campo" />
                  </Campo>
                  <Campo rotulo="Data">
                    <input name="data" type="date" defaultValue={hoje()} className="campo" />
                  </Campo>
                </FormAcao>
              </Janela>
              <Janela titulo="Nova conta" largura="max-w-xl" botao={<><Plus size={16} /> Nova conta</>}>
                <ContaForm />
              </Janela>
            </>
          )
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Indicador rotulo="Saldo consolidado" valor={moeda(total)} detalhe={`${ativas.length} conta(s) ativa(s)`} destaque={total < 0 ? "vermelho" : undefined} />
      </div>
      <Tabela>
        <thead>
          <tr>
            <th>Conta</th>
            <th>Tipo</th>
            <th>Banco / agência / conta</th>
            <th>Saldo inicial</th>
            <th className="text-right">Saldo atual</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {contas.map((c) => (
            <tr key={c.id} className={c.ativa ? "" : "opacity-50"}>
              <td>
                <Link href={`/financeiro?aba=extrato&conta=${c.id}`} className="link">
                  {c.nome}
                </Link>{" "}
                {!c.ativa && <Selo>inativa</Selo>}
              </td>
              <td>{ROTULOS.tipoConta[c.tipo]}</td>
              <td className="text-grafite/70">{[c.banco, c.agencia, c.conta].filter(Boolean).join(" / ") || "—"}</td>
              <td className="text-grafite/70">
                {moeda(c.saldo_inicial)} em {data(c.data_saldo_inicial)}
              </td>
              <td className={`text-right font-medium tabular-nums ${Number(c.saldo) < 0 ? "text-red-700" : "text-verde-900"}`}>{moeda(c.saldo)}</td>
              <td className="text-right">
                {isFinanceiro && (
                  <Janela titulo={`Editar ${c.nome}`} largura="max-w-xl" classeBotao="btn-secundario btn-sm" botao="Editar">
                    <ContaForm c={c} />
                  </Janela>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </Tabela>
    </>
  );
}
