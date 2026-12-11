import { redirect } from "next/navigation";
import { getSessao } from "@/lib/auth";
import { getConfig } from "@/lib/dados";
import { API_URL, apiSegura } from "@/lib/api";
import { FormAcao } from "@/components/client";
import { Cabecalho, Campo, Secao, Selo } from "@/components/ui";
import { salvarConfiguracoes } from "./actions";

export const metadata = { title: "Configurações" };

export default async function ConfiguracoesPage() {
  const { isAdmin } = await getSessao();
  if (!isAdmin) redirect("/");
  const [cfg, saude] = await Promise.all([getConfig(), apiSegura<{ ok: boolean }>("/saude")]);
  const campo = (chave: string, rotulo: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, className = "") => (
    <Campo rotulo={rotulo} className={className}>
      <input name={chave} defaultValue={cfg[chave] ?? ""} className="campo" {...props} />
    </Campo>
  );

  return (
    <>
      <Cabecalho titulo="Configurações" subtitulo="Dados da empresa (impressos em faturas, recibos e extratos) e padrões dos contratos" />
      <div className="grid gap-6 xl:grid-cols-3">
        <Secao titulo="Empresa e padrões" className="xl:col-span-2">
          <FormAcao acao={salvarConfiguracoes}>
            {campo("empresa_nome", "Razão social / nome", { required: true }, "sm:col-span-2")}
            {campo("empresa_cnpj", "CNPJ")}
            {campo("empresa_creci", "CRECI jurídico")}
            {campo("empresa_endereco", "Endereço", {}, "sm:col-span-2")}
            {campo("empresa_telefone", "Telefone")}
            {campo("empresa_email", "E-mail", { type: "email" })}
            {campo("taxa_adm_padrao", "Taxa de administração padrão (%)", { inputMode: "decimal" })}
            {campo("dias_repasse", "Repasse: dias após o pagamento", { inputMode: "numeric" })}
            {campo("multa_padrao", "Multa por atraso padrão (%)", { inputMode: "decimal" })}
            {campo("juros_padrao", "Juros ao mês padrão (%)", { inputMode: "decimal" })}
          </FormAcao>
        </Secao>
        <Secao titulo="API do ERP (Python)" className="h-fit">
          <p className="text-sm text-grafite/70">
            Endereço: <code className="text-xs">{API_URL}</code>
          </p>
          <p className="mt-2">{saude.dados?.ok ? <Selo cor="verde">Conectada</Selo> : <Selo cor="vermelho">Sem resposta</Selo>}</p>
          {saude.erro && <p className="mt-2 text-xs text-red-700">{saude.erro}</p>}
          <p className="mt-3 text-xs text-grafite/55">A API calcula cobranças, baixas, repasses, reajustes e relatórios. Configure o endereço em ERP_API_URL.</p>
        </Secao>
      </div>
    </>
  );
}
