import { FormAcao } from "@/components/client";
import { Campo } from "@/components/ui";
import { hoje } from "@/lib/format";
import type { Categoria, ContaBancaria, Movimento, Pessoa } from "@/lib/types";
import { salvarMovimento } from "./actions";

export function MovimentoForm({
  m,
  tipo,
  categorias,
  contas,
  pessoas,
}: {
  m?: Movimento;
  tipo: "receita" | "despesa";
  categorias: Categoria[];
  contas: ContaBancaria[];
  pessoas: Pick<Pessoa, "id" | "nome">[];
}) {
  const t = m?.tipo ?? tipo;
  return (
    <FormAcao acao={salvarMovimento}>
      {m && <input type="hidden" name="id" value={m.id} />}
      <input type="hidden" name="tipo" value={t} />
      <Campo rotulo="Descrição" className="sm:col-span-2">
        <input name="descricao" required defaultValue={m?.descricao} className="campo" />
      </Campo>
      <Campo rotulo="Valor (R$)">
        <input name="valor" inputMode="decimal" required defaultValue={m ? String(m.valor).replace(".", ",") : ""} className="campo" />
      </Campo>
      <Campo rotulo="Vencimento">
        <input name="vencimento" type="date" required defaultValue={m?.vencimento ?? hoje()} className="campo" />
      </Campo>
      <Campo rotulo="Categoria">
        <select name="categoria_id" defaultValue={m?.categoria_id ?? ""} className="campo">
          <option value="">—</option>
          {categorias
            .filter((c) => c.tipo === t && !c.transitoria)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
        </select>
      </Campo>
      <Campo rotulo="Conta">
        <select name="conta_id" defaultValue={m?.conta_id ?? ""} className="campo">
          <option value="">—</option>
          {contas.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo={t === "receita" ? "Cliente / pagador" : "Fornecedor / favorecido"}>
        <select name="pessoa_id" defaultValue={m?.pessoa_id ?? ""} className="campo">
          <option value="">—</option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Documento / NF">
        <input name="documento" defaultValue={m?.documento ?? ""} className="campo" />
      </Campo>
      {!m && (
        <>
          <Campo rotulo="Repetir por (meses)" dica="Para contas fixas: cria um lançamento por mês.">
            <input name="repetir" inputMode="numeric" defaultValue={1} className="campo" />
          </Campo>
          <div className="space-y-2 self-end pb-1">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="pago" className="size-4 accent-verde-900" /> Já {t === "receita" ? "recebido" : "pago"}
            </label>
            <input name="data_pagamento" type="date" defaultValue={hoje()} className="campo" aria-label="Data do pagamento" />
          </div>
        </>
      )}
      <Campo rotulo="Observações" className="sm:col-span-2">
        <textarea name="observacoes" rows={2} defaultValue={m?.observacoes ?? ""} className="campo" />
      </Campo>
    </FormAcao>
  );
}
