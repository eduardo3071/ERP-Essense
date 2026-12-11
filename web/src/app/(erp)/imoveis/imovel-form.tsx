import { FormAcao } from "@/components/client";
import { Campo } from "@/components/ui";
import { ROTULOS, TIPOS_IMOVEL, UFS } from "@/lib/format";
import type { Imovel, Pessoa } from "@/lib/types";
import { salvarImovel } from "./actions";

const n = (v: number | null | undefined) => (v == null ? "" : String(v).replace(".", ","));

export function ImovelForm({ i, proprietarios }: { i?: Imovel; proprietarios?: Pick<Pessoa, "id" | "nome">[] }) {
  return (
    <FormAcao acao={salvarImovel} className="grid gap-4 sm:grid-cols-6">
      {i && <input type="hidden" name="id" value={i.id} />}
      <Campo rotulo="Tipo" className="sm:col-span-2">
        <select name="tipo" defaultValue={i?.tipo ?? "Apartamento"} className="campo">
          {TIPOS_IMOVEL.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Finalidade" className="sm:col-span-2">
        <select name="finalidade" defaultValue={i?.finalidade ?? "residencial"} className="campo">
          {Object.entries(ROTULOS.finalidadeImovel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Situação" className="sm:col-span-2">
        <select name="status" defaultValue={i?.status ?? "disponivel"} className="campo">
          {Object.entries(ROTULOS.statusImovel).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      {proprietarios && (
        <Campo rotulo="Proprietário (100%)" className="sm:col-span-6" dica="Com mais de um proprietário, ajuste as partes depois, na página do imóvel.">
          <select name="proprietario_id" className="campo">
            <option value="">— escolher depois —</option>
            {proprietarios.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </select>
        </Campo>
      )}
      <Campo rotulo="CEP">
        <input name="cep" defaultValue={i?.cep ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Logradouro" className="sm:col-span-4">
        <input name="endereco" required defaultValue={i?.endereco ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Número">
        <input name="numero" defaultValue={i?.numero ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Complemento" className="sm:col-span-2">
        <input name="complemento" defaultValue={i?.complemento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Bairro" className="sm:col-span-2">
        <input name="bairro" defaultValue={i?.bairro ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Cidade">
        <input name="cidade" defaultValue={i?.cidade ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="UF">
        <select name="uf" defaultValue={i?.uf ?? ""} className="campo">
          <option value="">—</option>
          {UFS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Condomínio / edifício" className="sm:col-span-2">
        <input name="condominio_nome" defaultValue={i?.condominio_nome ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Matrícula" className="sm:col-span-2">
        <input name="matricula" defaultValue={i?.matricula ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Inscrição IPTU" className="sm:col-span-2">
        <input name="inscricao_iptu" defaultValue={i?.inscricao_iptu ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Área (m²)" className="sm:col-span-2">
        <input name="area_m2" inputMode="decimal" defaultValue={n(i?.area_m2)} className="campo" />
      </Campo>
      <Campo rotulo="Quartos" className="sm:col-span-2">
        <input name="quartos" inputMode="numeric" defaultValue={n(i?.quartos)} className="campo" />
      </Campo>
      <Campo rotulo="Vagas" className="sm:col-span-2">
        <input name="vagas" inputMode="numeric" defaultValue={n(i?.vagas)} className="campo" />
      </Campo>

      <p className="pt-2 text-sm font-medium text-verde-900 sm:col-span-6">Valores</p>
      <Campo rotulo="Aluguel (R$)" className="sm:col-span-2">
        <input name="valor_aluguel" inputMode="decimal" defaultValue={n(i?.valor_aluguel)} className="campo" />
      </Campo>
      <Campo rotulo="Condomínio mensal (R$)" className="sm:col-span-2">
        <input name="valor_condominio" inputMode="decimal" defaultValue={n(i?.valor_condominio)} className="campo" />
      </Campo>
      <Campo rotulo="IPTU mensal (R$)" className="sm:col-span-2">
        <input name="valor_iptu_mensal" inputMode="decimal" defaultValue={n(i?.valor_iptu_mensal)} className="campo" />
      </Campo>
      <Campo rotulo="Valor de venda (R$)" className="sm:col-span-3">
        <input name="valor_venda" inputMode="decimal" defaultValue={n(i?.valor_venda)} className="campo" />
      </Campo>
      <Campo rotulo="Taxa de administração (%)" className="sm:col-span-3" dica="Sugestão para novos contratos deste imóvel.">
        <input name="taxa_administracao" inputMode="decimal" defaultValue={n(i?.taxa_administracao)} className="campo" />
      </Campo>
      <Campo rotulo="Observações" className="sm:col-span-6">
        <textarea name="observacoes" rows={2} defaultValue={i?.observacoes ?? ""} className="campo" />
      </Campo>
    </FormAcao>
  );
}
