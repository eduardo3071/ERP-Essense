import { FormAcao } from "@/components/client";
import { Campo } from "@/components/ui";
import { ROTULOS, enderecoCurto } from "@/lib/format";
import type { Contrato, Pessoa } from "@/lib/types";
import { salvarContrato } from "./actions";

type ImovelOpcao = { id: string; codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null; status: string; valor_aluguel: number | null };
type PessoaOpcao = Pick<Pessoa, "id" | "nome" | "cpf_cnpj">;

const n = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));

export function ContratoForm({
  c,
  imoveis,
  pessoas,
  imovelPadrao,
  padroes,
}: {
  c?: Contrato;
  imoveis: ImovelOpcao[];
  pessoas: PessoaOpcao[];
  imovelPadrao?: string;
  padroes: Record<string, string | null>;
}) {
  const imovelSel = imoveis.find((i) => i.id === (c?.imovel_id ?? imovelPadrao));
  return (
    <FormAcao acao={salvarContrato} className="grid gap-4 sm:grid-cols-6">
      {c && <input type="hidden" name="id" value={c.id} />}
      <Campo rotulo="Imóvel" className="sm:col-span-3">
        <select name="imovel_id" required defaultValue={c?.imovel_id ?? imovelPadrao ?? ""} className="campo">
          <option value="">Escolha…</option>
          {imoveis.map((i) => (
            <option key={i.id} value={i.id}>
              {i.codigo} · {enderecoCurto(i)}
              {i.status === "locado" && i.id !== c?.imovel_id ? " (locado)" : ""}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Inquilino (locatário)" className="sm:col-span-3">
        <select name="inquilino_id" required defaultValue={c?.inquilino_id ?? ""} className="campo">
          <option value="">Escolha…</option>
          {pessoas.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Situação" className="sm:col-span-2">
        <select name="status" defaultValue={c?.status ?? "ativo"} className="campo">
          {Object.entries(ROTULOS.statusContrato).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Finalidade" className="sm:col-span-2">
        <select name="finalidade" defaultValue={c?.finalidade ?? "residencial"} className="campo">
          {Object.entries(ROTULOS.finalidadeContrato).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Aluguel (R$)" className="sm:col-span-2">
        <input name="valor_aluguel" inputMode="decimal" required defaultValue={n(c?.valor_aluguel ?? imovelSel?.valor_aluguel)} className="campo" />
      </Campo>
      <Campo rotulo="Início" className="sm:col-span-2">
        <input name="data_inicio" type="date" required defaultValue={c?.data_inicio ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Prazo (meses)" className="sm:col-span-2">
        <input name="prazo_meses" inputMode="numeric" defaultValue={c?.prazo_meses ?? 30} className="campo" />
      </Campo>
      <Campo rotulo="Término" className="sm:col-span-2" dica="Vazio = calculado pelo prazo.">
        <input name="data_fim" type="date" defaultValue={c?.data_fim ?? ""} className="campo" />
      </Campo>

      <p className="pt-2 text-sm font-medium text-verde-900 sm:col-span-6">Cobrança e repasse</p>
      <Campo rotulo="Dia de vencimento" className="sm:col-span-2">
        <input name="dia_vencimento" inputMode="numeric" defaultValue={c?.dia_vencimento ?? 10} className="campo" />
      </Campo>
      <Campo rotulo="Dia do repasse" className="sm:col-span-2" dica={`Vazio = ${padroes.dias_repasse ?? 5} dias após o pagamento.`}>
        <input name="dia_repasse" inputMode="numeric" defaultValue={c?.dia_repasse ?? ""} className="campo" />
      </Campo>
      <label className="flex items-center gap-2 self-end pb-2 text-sm sm:col-span-2">
        <input type="checkbox" name="repasse_garantido" defaultChecked={c?.repasse_garantido} className="size-4 accent-verde-900" /> Repasse garantido
      </label>
      <Campo rotulo="Taxa de administração (%)" className="sm:col-span-2">
        <input name="taxa_administracao" inputMode="decimal" defaultValue={n(c?.taxa_administracao) || padroes.taxa_adm_padrao || "10"} className="campo" />
      </Campo>
      <Campo rotulo="Taxa de intermediação (%)" className="sm:col-span-2" dica="Sobre o 1º aluguel, no lugar da administração.">
        <input name="taxa_intermediacao" inputMode="decimal" defaultValue={n(c?.taxa_intermediacao) || "0"} className="campo" />
      </Campo>
      <Campo rotulo="Desconto pontualidade (R$)" className="sm:col-span-2">
        <input name="desconto_pontualidade" inputMode="decimal" defaultValue={n(c?.desconto_pontualidade) || "0"} className="campo" />
      </Campo>
      <Campo rotulo="Multa por atraso (%)" className="sm:col-span-2">
        <input name="multa_atraso" inputMode="decimal" defaultValue={n(c?.multa_atraso) || padroes.multa_padrao || "10"} className="campo" />
      </Campo>
      <Campo rotulo="Juros ao mês (%)" className="sm:col-span-2">
        <input name="juros_mes" inputMode="decimal" defaultValue={n(c?.juros_mes) || padroes.juros_padrao || "1"} className="campo" />
      </Campo>
      <Campo rotulo="Seguro incêndio mensal (R$)" className="sm:col-span-2">
        <input name="valor_seguro_incendio" inputMode="decimal" defaultValue={n(c?.valor_seguro_incendio) || "0"} className="campo" />
      </Campo>
      <div className="flex flex-wrap gap-6 text-sm sm:col-span-6">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="cobrar_condominio" defaultChecked={c?.cobrar_condominio} className="size-4 accent-verde-900" /> Cobrar condomínio na fatura
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="cobrar_iptu" defaultChecked={c?.cobrar_iptu} className="size-4 accent-verde-900" /> Cobrar IPTU na fatura
        </label>
      </div>

      <p className="pt-2 text-sm font-medium text-verde-900 sm:col-span-6">Reajuste</p>
      <Campo rotulo="Índice" className="sm:col-span-3">
        <select name="indice_reajuste" defaultValue={c?.indice_reajuste ?? "IGPM"} className="campo">
          {Object.entries(ROTULOS.indice).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Último reajuste" className="sm:col-span-3" dica="Para contratos antigos migrados de outro sistema.">
        <input name="ultimo_reajuste" type="date" defaultValue={c?.ultimo_reajuste ?? ""} className="campo" />
      </Campo>

      <p className="pt-2 text-sm font-medium text-verde-900 sm:col-span-6">Garantia</p>
      <Campo rotulo="Tipo de garantia" className="sm:col-span-2">
        <select name="garantia" defaultValue={c?.garantia ?? "fiador"} className="campo">
          {Object.entries(ROTULOS.garantia).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Valor da garantia (R$)" className="sm:col-span-2">
        <input name="valor_garantia" inputMode="decimal" defaultValue={n(c?.valor_garantia)} className="campo" />
      </Campo>
      <Campo rotulo="Apólice / detalhes" className="sm:col-span-2">
        <input name="detalhes_garantia" defaultValue={c?.detalhes_garantia ?? ""} className="campo" />
      </Campo>
      {!c && (
        <Campo rotulo="Fiadores" className="sm:col-span-6" dica="Segure Ctrl para escolher mais de um.">
          <select name="fiadores" multiple className="campo h-28">
            {pessoas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="Observações" className="sm:col-span-6">
        <textarea name="observacoes" rows={2} defaultValue={c?.observacoes ?? ""} className="campo" />
      </Campo>
    </FormAcao>
  );
}
