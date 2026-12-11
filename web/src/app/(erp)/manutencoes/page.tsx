import Link from "next/link";
import { Plus } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { getImoveisSelect, getPessoas } from "@/lib/dados";
import { FormAcao, Janela, SelectAuto } from "@/components/client";
import { Cabecalho, Campo, Selo, Tabela, Vazio, corPrioridade, corStatusChamado } from "@/components/ui";
import { ROTULOS, data, enderecoCurto, hoje, moeda } from "@/lib/format";
import type { Chamado, Pessoa } from "@/lib/types";
import { lancarCusto, salvarChamado } from "./actions";

export const metadata = { title: "Manutenções" };

type Linha = Chamado & {
  imovel: { id: string; codigo: string; endereco: string; numero: string | null; complemento: string | null; bairro: string | null };
  fornecedor: { nome: string } | null;
  contrato: { codigo: string } | null;
};
type ImovelOpcao = Awaited<ReturnType<typeof getImoveisSelect>>[number];

function ChamadoForm({ c, imoveis, fornecedores, imovelPadrao }: { c?: Chamado; imoveis: ImovelOpcao[]; fornecedores: Pick<Pessoa, "id" | "nome">[]; imovelPadrao?: string }) {
  return (
    <FormAcao acao={salvarChamado}>
      {c && <input type="hidden" name="id" value={c.id} />}
      {c?.contrato_id && <input type="hidden" name="contrato_id" value={c.contrato_id} />}
      <Campo rotulo="Imóvel" className="sm:col-span-2">
        <select name="imovel_id" required defaultValue={c?.imovel_id ?? imovelPadrao ?? ""} className="campo">
          <option value="">Escolha…</option>
          {imoveis.map((i) => (
            <option key={i.id} value={i.id}>
              {i.codigo} · {enderecoCurto(i)}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Título" className="sm:col-span-2">
        <input name="titulo" required defaultValue={c?.titulo} placeholder="Ex.: Vazamento no banheiro social" className="campo" />
      </Campo>
      <Campo rotulo="Descrição" className="sm:col-span-2">
        <textarea name="descricao" rows={3} defaultValue={c?.descricao ?? ""} className="campo" />
      </Campo>
      <Campo rotulo="Prioridade">
        <select name="prioridade" defaultValue={c?.prioridade ?? "media"} className="campo">
          {Object.entries(ROTULOS.prioridade).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Situação">
        <select name="status" defaultValue={c?.status ?? "aberto"} className="campo">
          {Object.entries(ROTULOS.statusChamado).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Fornecedor / prestador">
        <select name="fornecedor_id" defaultValue={c?.fornecedor_id ?? ""} className="campo">
          <option value="">—</option>
          {fornecedores.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Custo (R$)">
        <input name="custo" inputMode="decimal" defaultValue={c?.custo != null ? String(c.custo).replace(".", ",") : ""} className="campo" />
      </Campo>
      <Campo rotulo="Quem paga">
        <select name="responsavel_custo" defaultValue={c?.responsavel_custo ?? "proprietario"} className="campo">
          {Object.entries(ROTULOS.responsavelCusto).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Campo>
      <Campo rotulo="Abertura">
        <input name="data_abertura" type="date" defaultValue={c?.data_abertura ?? hoje()} className="campo" />
      </Campo>
      <Campo rotulo="Conclusão">
        <input name="data_conclusao" type="date" defaultValue={c?.data_conclusao ?? ""} className="campo" />
      </Campo>
    </FormAcao>
  );
}

export default async function ManutencoesPage({ searchParams }: PageProps<"/manutencoes">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "abertos";
  const imovel = typeof sp.imovel === "string" ? sp.imovel : "";
  const { supabase } = await getSessao();

  let consulta = supabase
    .from("chamados")
    .select("*, imovel:imoveis(id, codigo, endereco, numero, complemento, bairro), fornecedor:pessoas(nome), contrato:contratos(codigo)")
    .order("data_abertura", { ascending: false })
    .limit(500);
  if (status === "abertos") consulta = consulta.in("status", ["aberto", "em_andamento"]);
  else if (status !== "todos") consulta = consulta.eq("status", status);
  if (imovel) consulta = consulta.eq("imovel_id", imovel);
  const [{ data: dados }, imoveis, fornecedores] = await Promise.all([consulta, getImoveisSelect(), getPessoas("fornecedor")]);
  const chamados = (dados ?? []) as unknown as Linha[];

  return (
    <>
      <Cabecalho
        titulo="Manutenções"
        subtitulo="Ordens de serviço dos imóveis administrados"
        acoes={
          <Janela titulo="Novo chamado" largura="max-w-2xl" botao={<><Plus size={16} /> Novo chamado</>}>
            <ChamadoForm imoveis={imoveis} fornecedores={fornecedores} imovelPadrao={imovel || undefined} />
          </Janela>
        }
      />
      <form className="mb-4 flex flex-wrap items-center gap-2">
        <SelectAuto name="status" defaultValue={status} className="campo w-auto">
          <option value="abertos">Abertos e em andamento</option>
          {Object.entries(ROTULOS.statusChamado).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
          <option value="todos">Todos</option>
        </SelectAuto>
        {imovel && <input type="hidden" name="imovel" value={imovel} />}
        {imovel && (
          <Link href="/manutencoes" className="text-sm text-grafite/60 hover:underline">
            todos os imóveis
          </Link>
        )}
      </form>
      {chamados.length === 0 ? (
        <Vazio titulo="Nenhum chamado" texto="Registre aqui consertos e serviços. Ao concluir, lance o custo para o proprietário, o inquilino ou a imobiliária." />
      ) : (
        <Tabela>
          <thead>
            <tr>
              <th>Nº</th>
              <th>Chamado</th>
              <th>Imóvel</th>
              <th>Abertura</th>
              <th>Prioridade</th>
              <th className="text-right">Custo</th>
              <th>Situação</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {chamados.map((c) => (
              <tr key={c.id}>
                <td>{c.numero}</td>
                <td>
                  {c.titulo}
                  {c.fornecedor && <span className="block text-xs text-grafite/55">{c.fornecedor.nome}</span>}
                </td>
                <td>
                  <Link href={`/imoveis/${c.imovel.id}`} className="link">
                    {c.imovel.codigo}
                  </Link>{" "}
                  <span className="text-grafite/60">{enderecoCurto(c.imovel)}</span>
                </td>
                <td>{data(c.data_abertura)}</td>
                <td>
                  <Selo cor={corPrioridade[c.prioridade]}>{ROTULOS.prioridade[c.prioridade]}</Selo>
                </td>
                <td className="text-right tabular-nums">
                  {moeda(c.custo)}
                  {c.custo != null && <span className="block text-xs text-grafite/55">{ROTULOS.responsavelCusto[c.responsavel_custo]}</span>}
                </td>
                <td>
                  <Selo cor={corStatusChamado[c.status]}>{ROTULOS.statusChamado[c.status]}</Selo>
                  {c.lancado && <span className="block text-xs text-verde-700">custo lançado</span>}
                </td>
                <td className="text-right whitespace-nowrap">
                  <div className="flex justify-end gap-2">
                    <Janela titulo={`Chamado #${c.numero}`} largura="max-w-2xl" classeBotao="btn-secundario btn-sm" botao="Editar">
                      <ChamadoForm c={c} imoveis={imoveis} fornecedores={fornecedores} />
                    </Janela>
                    {c.status === "concluido" && !c.lancado && c.custo != null && Number(c.custo) > 0 && (
                      <Janela titulo="Lançar custo da manutenção" largura="max-w-md" classeBotao="btn-cobre btn-sm" botao="Lançar custo">
                        <FormAcao acao={lancarCusto} botao="Lançar" className="grid gap-4">
                          <input type="hidden" name="id" value={c.id} />
                          <p className="text-sm text-grafite/70">
                            {moeda(c.custo)} por conta do(a) <b>{ROTULOS.responsavelCusto[c.responsavel_custo].toLowerCase()}</b>:{" "}
                            {c.responsavel_custo === "proprietario"
                              ? "será descontado no próximo repasse."
                              : c.responsavel_custo === "inquilino"
                                ? "será cobrado na próxima fatura."
                                : "vira uma conta a pagar no financeiro."}
                          </p>
                          {c.responsavel_custo === "inquilino" && (
                            <label className="flex items-center gap-2 text-sm">
                              <input type="checkbox" name="repassar" className="size-4 accent-verde-900" /> O proprietário pagou o serviço (repassar a ele)
                            </label>
                          )}
                        </FormAcao>
                      </Janela>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </Tabela>
      )}
    </>
  );
}
