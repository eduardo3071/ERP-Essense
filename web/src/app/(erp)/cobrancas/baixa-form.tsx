"use client";

import { useEffect, useState, useTransition } from "react";
import { FormAcao } from "@/components/client";
import { Campo } from "@/components/ui";
import { ROTULOS, moeda } from "@/lib/format";
import type { ContaBancaria } from "@/lib/types";
import { baixarCobranca, calcularBaixa, type Calculo } from "./actions";

/** Baixa de cobrança: mostra multa, juros e desconto calculados pela API para a data escolhida. */
export function BaixaForm({ id, hoje, contas }: { id: string; hoje: string; contas: Pick<ContaBancaria, "id" | "nome">[] }) {
  const [dataPag, setDataPag] = useState(hoje);
  const [calc, setCalc] = useState<Calculo>();
  const [erro, setErro] = useState<string>();
  const [carregando, iniciar] = useTransition();

  useEffect(() => {
    if (!dataPag) return;
    iniciar(async () => {
      const r = await calcularBaixa(id, dataPag);
      setCalc(r.calculo);
      setErro(r.erro);
    });
  }, [id, dataPag]);

  return (
    <FormAcao acao={baixarCobranca} botao="Confirmar pagamento" pendente="Registrando…">
      <input type="hidden" name="id" value={id} />
      <Campo rotulo="Data do pagamento">
        <input type="date" name="data_pagamento" required value={dataPag} onChange={(e) => setDataPag(e.target.value)} className="campo" />
      </Campo>
      <Campo rotulo="Forma">
        <select name="forma_pagamento" defaultValue="boleto" className="campo">
          {Object.entries(ROTULOS.formaPagamento).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <div className="rounded-xl bg-fundo p-4 text-sm sm:col-span-2">
        {erro ? (
          <p className="text-red-700">{erro}</p>
        ) : !calc || carregando ? (
          <p className="text-grafite/60">Calculando…</p>
        ) : (
          <dl className="grid grid-cols-2 gap-x-6 gap-y-1 tabular-nums">
            <dt>Valor da cobrança</dt>
            <dd className="text-right">{moeda(calc.valor)}</dd>
            {calc.dias_atraso > 0 && (
              <>
                <dt className="text-red-700">Multa ({calc.dias_atraso} dias de atraso)</dt>
                <dd className="text-right text-red-700">{moeda(calc.multa)}</dd>
                <dt className="text-red-700">Juros</dt>
                <dd className="text-right text-red-700">{moeda(calc.juros)}</dd>
              </>
            )}
            {Number(calc.desconto) > 0 && (
              <>
                <dt className="text-verde-700">Desconto de pontualidade</dt>
                <dd className="text-right text-verde-700">− {moeda(calc.desconto)}</dd>
              </>
            )}
            <dt className="mt-1 border-t border-black/10 pt-1 font-medium">Total a receber</dt>
            <dd className="mt-1 border-t border-black/10 pt-1 text-right font-medium text-verde-900">{moeda(calc.total)}</dd>
          </dl>
        )}
      </div>
      <Campo rotulo="Valor recebido (R$)" dica="Vazio = total calculado.">
        <input name="valor_pago" inputMode="decimal" placeholder={calc ? calc.total.replace(".", ",") : ""} className="campo" />
      </Campo>
      <Campo rotulo="Conta de entrada">
        <select name="conta_id" className="campo">
          {contas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Observação" className="sm:col-span-2">
        <input name="observacoes" className="campo" />
      </Campo>
    </FormAcao>
  );
}
