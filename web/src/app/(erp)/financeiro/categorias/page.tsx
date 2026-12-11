import { Plus } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getCategorias } from "@/lib/dados";
import { FormAcao, Janela } from "@/components/client";
import { Cabecalho, Campo, Secao, Selo } from "@/components/ui";
import { excluirCategoria, salvarCategoria } from "../actions";

export const metadata = { title: "Plano de contas" };

export default async function CategoriasPage() {
  const { isFinanceiro } = await getSessao();
  const categorias = await getCategorias();

  return (
    <>
      <Cabecalho
        voltar={{ href: "/financeiro", rotulo: "Financeiro" }}
        titulo="Plano de contas"
        subtitulo="Categorias usadas no DRE e no fluxo de caixa"
        acoes={
          isFinanceiro && (
            <Janela titulo="Nova categoria" largura="max-w-lg" botao={<><Plus size={16} /> Nova categoria</>}>
              <FormAcao acao={salvarCategoria}>
                <Campo rotulo="Nome" className="sm:col-span-2">
                  <input name="nome" required className="campo" />
                </Campo>
                <Campo rotulo="Tipo">
                  <select name="tipo" className="campo">
                    <option value="despesa">Despesa</option>
                    <option value="receita">Receita</option>
                  </select>
                </Campo>
                <Campo rotulo="Grupo">
                  <input name="grupo" placeholder="Ex.: Administrativas" className="campo" />
                </Campo>
              </FormAcao>
            </Janela>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        {(["receita", "despesa"] as const).map((tipo) => (
          <Secao key={tipo} titulo={tipo === "receita" ? "Receitas" : "Despesas"}>
            <ul className="divide-y divide-black/5 text-sm">
              {categorias
                .filter((c) => c.tipo === tipo)
                .map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-2 py-2">
                    <span>
                      {c.nome} <span className="text-xs text-grafite/50">{c.grupo}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {c.transitoria && <Selo cor="azul">fora do DRE</Selo>}
                      {c.sistema ? (
                        <Selo>sistema</Selo>
                      ) : (
                        isFinanceiro && (
                          <FormAcao acao={excluirCategoria} botao="Excluir" pendente="…" className="flex" classeBotao="text-xs text-red-700 hover:underline" confirmar={`Excluir a categoria ${c.nome}?`}>
                            <input type="hidden" name="id" value={c.id} />
                          </FormAcao>
                        )
                      )}
                    </span>
                  </li>
                ))}
            </ul>
          </Secao>
        ))}
      </div>
    </>
  );
}
