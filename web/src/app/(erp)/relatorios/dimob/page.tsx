import { Download } from "lucide-react";
import { apiSegura } from "@/lib/api";
import { Aviso, Cabecalho, Vazio } from "@/components/ui";
import { data, documento, moeda } from "@/lib/format";

export const metadata = { title: "DIMOB" };

type Linha = {
  contrato: string;
  data_contrato: string;
  proprietario: string;
  cpf_cnpj_proprietario: string;
  inquilino: string;
  cpf_cnpj_inquilino: string;
  endereco: string;
  total_aluguel: string;
  total_comissao: string;
};

export default async function DimobPage({ searchParams }: PageProps<"/relatorios/dimob">) {
  const sp = await searchParams;
  const anoAtual = new Date().getFullYear();
  const ano = typeof sp.ano === "string" && /^\d{4}$/.test(sp.ano) ? Number(sp.ano) : anoAtual - 1;
  const { dados, erro } = await apiSegura<Linha[]>(`/relatorios/dimob?ano=${ano}`);
  const semDoc = (dados ?? []).filter((l) => !l.cpf_cnpj_proprietario || !l.cpf_cnpj_inquilino).length;

  return (
    <>
      <Cabecalho
        voltar={{ href: "/relatorios", rotulo: "Relatórios" }}
        titulo={`DIMOB ${ano}`}
        subtitulo="Aluguéis pagos e comissões retidas no ano, por contrato e proprietário (regime de caixa)"
        acoes={
          <a href={`/relatorios/dimob/csv?ano=${ano}`} className="btn-primario">
            <Download size={16} /> Baixar planilha (CSV)
          </a>
        }
      />
      <form className="mb-6 flex items-end gap-2">
        <label>
          <span className="rotulo">Ano-calendário</span>
          <select name="ano" defaultValue={ano} className="campo w-32">
            {Array.from({ length: 6 }, (_, k) => anoAtual - k).map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <button className="btn-secundario">Atualizar</button>
      </form>
      <Aviso>
        Esta é a base de conferência para a declaração. A planilha traz os valores mês a mês; use-a para preencher o programa da Receita Federal (o arquivo no layout oficial não é gerado aqui).
      </Aviso>
      {semDoc > 0 && <Aviso cor="vermelho">{semDoc} linha(s) sem CPF/CNPJ do proprietário ou do inquilino. Complete os cadastros antes de declarar.</Aviso>}
      {erro && <Aviso cor="vermelho">{erro}</Aviso>}
      {dados && dados.length === 0 && <Vazio titulo={`Nenhum aluguel pago em ${ano}`} />}
      {dados && dados.length > 0 && (
        <div className="card overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Contrato</th>
                <th>Proprietário</th>
                <th>Inquilino</th>
                <th>Imóvel</th>
                <th className="text-right">Aluguéis</th>
                <th className="text-right">Comissões</th>
              </tr>
            </thead>
            <tbody>
              {dados.map((l) => (
                <tr key={`${l.contrato}-${l.cpf_cnpj_proprietario}-${l.proprietario}`}>
                  <td>
                    {l.contrato}
                    <span className="block text-xs text-grafite/55">{data(l.data_contrato)}</span>
                  </td>
                  <td>
                    {l.proprietario}
                    <span className={`block text-xs ${l.cpf_cnpj_proprietario ? "text-grafite/55" : "text-red-700"}`}>{l.cpf_cnpj_proprietario ? documento(l.cpf_cnpj_proprietario) : "sem CPF/CNPJ"}</span>
                  </td>
                  <td>
                    {l.inquilino}
                    <span className={`block text-xs ${l.cpf_cnpj_inquilino ? "text-grafite/55" : "text-red-700"}`}>{l.cpf_cnpj_inquilino ? documento(l.cpf_cnpj_inquilino) : "sem CPF/CNPJ"}</span>
                  </td>
                  <td className="max-w-xs text-grafite/70">{l.endereco}</td>
                  <td className="text-right tabular-nums">{moeda(l.total_aluguel)}</td>
                  <td className="text-right tabular-nums">{moeda(l.total_comissao)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
