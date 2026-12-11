import { FormAcao } from "@/components/client";
import { Campo } from "@/components/ui";
import { ROTULOS, UFS } from "@/lib/format";
import type { Papel, Pessoa } from "@/lib/types";
import { salvarPessoa } from "./actions";

export function PessoaForm({ p, papelPadrao }: { p?: Pessoa; papelPadrao?: Papel }) {
  const papeis = p?.papeis ?? (papelPadrao ? [papelPadrao] : []);
  return (
    <FormAcao acao={salvarPessoa} className="grid gap-4 sm:grid-cols-6">
      {p && <input type="hidden" name="id" value={p.id} />}
      <fieldset className="sm:col-span-6">
        <span className="rotulo">Papéis</span>
        <div className="flex flex-wrap gap-4">
          {Object.entries(ROTULOS.papel).map(([k, v]) => (
            <label key={k} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="papeis" value={k} defaultChecked={papeis.includes(k as Papel)} className="size-4 accent-verde-900" />
              {v}
            </label>
          ))}
        </div>
      </fieldset>
      <Campo rotulo="Tipo">
        <select name="tipo_pessoa" defaultValue={p?.tipo_pessoa ?? "PF"} className="campo">
          <option value="PF">Pessoa física</option>
          <option value="PJ">Pessoa jurídica</option>
        </select>
      </Campo>
      <Campo rotulo="Nome / razão social" className="sm:col-span-3">
        <input name="nome" required defaultValue={p?.nome} className="campo" />
      </Campo>
      <Campo rotulo="CPF / CNPJ" className="sm:col-span-2">
        <input name="cpf_cnpj" defaultValue={p?.cpf_cnpj ?? ""} inputMode="numeric" className="campo" />
      </Campo>
      <Campo rotulo="RG / IE" className="sm:col-span-2">
        <input name="rg_ie" defaultValue={p?.rg_ie ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Nascimento" className="sm:col-span-2">
        <input name="data_nascimento" type="date" defaultValue={p?.data_nascimento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Estado civil" className="sm:col-span-2">
        <select name="estado_civil" defaultValue={p?.estado_civil ?? ""} className="campo">
          <option value="">—</option>
          {["Solteiro(a)", "Casado(a)", "União estável", "Divorciado(a)", "Viúvo(a)"].map((e) => (
            <option key={e}>{e}</option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Profissão" className="sm:col-span-3">
        <input name="profissao" defaultValue={p?.profissao ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Nacionalidade" className="sm:col-span-3">
        <input name="nacionalidade" defaultValue={p?.nacionalidade ?? "Brasileira"} className="campo" />
      </Campo>
      <Campo rotulo="E-mail" className="sm:col-span-2">
        <input name="email" type="email" defaultValue={p?.email ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Celular / WhatsApp" className="sm:col-span-2">
        <input name="celular" defaultValue={p?.celular ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Telefone" className="sm:col-span-2">
        <input name="telefone" defaultValue={p?.telefone ?? ""} className="campo" />
      </Campo>

      <p className="pt-2 text-sm font-medium text-verde-900 sm:col-span-6">Endereço</p>
      <Campo rotulo="CEP">
        <input name="cep" defaultValue={p?.cep ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Logradouro" className="sm:col-span-4">
        <input name="endereco" defaultValue={p?.endereco ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Número">
        <input name="numero" defaultValue={p?.numero ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Complemento" className="sm:col-span-2">
        <input name="complemento" defaultValue={p?.complemento ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Bairro" className="sm:col-span-2">
        <input name="bairro" defaultValue={p?.bairro ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Cidade">
        <input name="cidade" defaultValue={p?.cidade ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="UF">
        <select name="uf" defaultValue={p?.uf ?? ""} className="campo">
          <option value="">—</option>
          {UFS.map((u) => (
            <option key={u}>{u}</option>
          ))}
        </select>
      </Campo>

      <p className="pt-2 text-sm font-medium text-verde-900 sm:col-span-6">Dados bancários (para repasses e pagamentos)</p>
      <Campo rotulo="Banco" className="sm:col-span-2">
        <input name="banco" defaultValue={p?.banco ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Agência">
        <input name="agencia" defaultValue={p?.agencia ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Conta">
        <input name="conta" defaultValue={p?.conta ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Tipo de conta" className="sm:col-span-2">
        <select name="tipo_conta" defaultValue={p?.tipo_conta ?? ""} className="campo">
          <option value="">—</option>
          <option>Corrente</option>
          <option>Poupança</option>
          <option>Pagamento</option>
        </select>
      </Campo>
      <Campo rotulo="Chave Pix" className="sm:col-span-3">
        <input name="chave_pix" defaultValue={p?.chave_pix ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Favorecido (se diferente)" className="sm:col-span-3">
        <input name="favorecido" defaultValue={p?.favorecido ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Observações" className="sm:col-span-6">
        <textarea name="observacoes" rows={2} defaultValue={p?.observacoes ?? ""} className="campo" />
      </Campo>
      {p && (
        <label className="flex items-center gap-2 text-sm sm:col-span-6">
          <input type="hidden" name="ativo" value="off" />
          <input type="checkbox" name="ativo" value="on" defaultChecked={p.ativo} className="size-4 accent-verde-900" /> Cadastro ativo
        </label>
      )}
    </FormAcao>
  );
}
