import { redirect } from "next/navigation";
import { UserPlus } from "lucide-react";
import { getEquipe, getSessao } from "@/lib/auth";
import { secretKeyConfigurada } from "@/lib/supabase/server";
import { FormAcao, Janela } from "@/components/client";
import { Cabecalho, Campo, Selo } from "@/components/ui";
import { ROTULOS, data } from "@/lib/format";
import { aprovarMembro, atualizarMembro, criarUsuario, recusarMembro } from "./actions";

export const metadata = { title: "Equipe" };

const opcoesCargo = Object.entries(ROTULOS.cargo).map(([k, v]) => (
  <option key={k} value={k}>
    {v}
  </option>
));

export default async function EquipePage() {
  const { isAdmin, user } = await getSessao();
  if (!isAdmin) redirect("/");
  const equipe = await getEquipe();
  const temSecret = secretKeyConfigurada();
  const pendentes = equipe.filter((p) => !p.ativo);

  return (
    <>
      <Cabecalho
        titulo="Equipe"
        subtitulo="Quem tem acesso ao ERP e o que cada um pode fazer"
        acoes={
          temSecret ? (
            <Janela titulo="Novo usuário" largura="max-w-lg" botao={<><UserPlus size={16} /> Novo usuário</>}>
              <FormAcao acao={criarUsuario} botao="Criar usuário" pendente="Criando…">
                <Campo rotulo="Nome" className="sm:col-span-2">
                  <input name="nome" required className="campo" />
                </Campo>
                <Campo rotulo="E-mail">
                  <input name="email" type="email" required className="campo" />
                </Campo>
                <Campo rotulo="Senha provisória">
                  <input name="senha" required minLength={8} autoComplete="new-password" className="campo" />
                </Campo>
                <Campo rotulo="Telefone">
                  <input name="telefone" className="campo" />
                </Campo>
                <Campo rotulo="Cargo">
                  <select name="cargo" defaultValue="operacional" className="campo">
                    {opcoesCargo}
                  </select>
                </Campo>
              </FormAcao>
            </Janela>
          ) : (
            <span className="max-w-xs text-xs text-grafite/50">Configure SUPABASE_SECRET_KEY para criar usuários por aqui. Sem ela, a pessoa usa “Solicitar acesso” no login.</span>
          )
        }
      />

      <div className="mb-6 grid gap-3 text-sm text-grafite/70 sm:grid-cols-2 xl:grid-cols-4">
        <p className="card p-4"><b className="text-verde-900">Administrador</b> e <b className="text-verde-900">Gerente</b>: tudo, inclusive equipe e configurações.</p>
        <p className="card p-4"><b className="text-verde-900">Financeiro</b>: gera cobranças, dá baixa, paga repasses e lança contas.</p>
        <p className="card p-4"><b className="text-verde-900">Operacional</b>: cadastros, contratos e manutenções; consulta o financeiro.</p>
        <p className="card p-4">Quem usa <b className="text-verde-900">Solicitar acesso</b> no login aparece aqui como pendente até você aprovar.</p>
      </div>

      {pendentes.length > 0 && (
        <section className="card mb-6 border-cobre/40 bg-cobre-100/40 p-5">
          <h2 className="font-medium text-verde-900">Aguardando aprovação ({pendentes.length})</h2>
          <p className="mb-3 text-sm text-grafite/60">Pessoas que pediram acesso pela tela de login, ou usuários desativados. Só aprove quem é da equipe Essense.</p>
          <ul className="divide-y divide-black/5">
            {pendentes.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{p.nome}</p>
                  <p className="text-xs text-grafite/55">
                    {p.email} · pediu em {data(p.created_at)}
                  </p>
                </div>
                <FormAcao acao={aprovarMembro} botao="Aprovar" pendente="…" className="flex flex-wrap items-start gap-2" classeBotao="btn-primario btn-sm">
                  <input type="hidden" name="id" value={p.id} />
                  <select name="cargo" defaultValue="operacional" className="campo w-auto py-1.5">
                    {opcoesCargo}
                  </select>
                </FormAcao>
                {temSecret && (
                  <FormAcao acao={recusarMembro} botao="Recusar" pendente="…" className="flex" classeBotao="btn-perigo btn-sm" confirmar={`Recusar e excluir a conta de ${p.nome}?`}>
                    <input type="hidden" name="id" value={p.id} />
                  </FormAcao>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="card overflow-x-auto">
        <table className="tabela">
          <thead>
            <tr>
              <th>Nome</th>
              <th>E-mail</th>
              <th>Desde</th>
              <th>Cargo · Ativo</th>
            </tr>
          </thead>
          <tbody>
            {equipe
              .filter((p) => p.ativo)
              .map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.nome} {p.id === user.id && <Selo cor="cobre">você</Selo>}
                  </td>
                  <td>{p.email}</td>
                  <td>{data(p.created_at)}</td>
                  <td className="py-2">
                    {p.id === user.id ? (
                      <Selo cor="verde">{ROTULOS.cargo[p.cargo]}</Selo>
                    ) : (
                      <FormAcao acao={atualizarMembro} botao="Salvar" pendente="…" className="flex flex-wrap items-center gap-3" classeBotao="btn-secundario btn-sm">
                        <input type="hidden" name="id" value={p.id} />
                        <select name="cargo" defaultValue={p.cargo} className="campo w-auto py-1.5">
                          {opcoesCargo}
                        </select>
                        <label className="flex items-center gap-1.5 text-sm">
                          <input type="checkbox" name="ativo" defaultChecked={p.ativo} className="size-4 accent-verde-900" /> ativo
                        </label>
                      </FormAcao>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
