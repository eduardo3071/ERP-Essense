import { getSessao } from "@/lib/auth";
import { FormAcao } from "@/components/client";
import { Cabecalho, Campo, Secao } from "@/components/ui";
import { ROTULOS } from "@/lib/format";
import { atualizarPerfil } from "../equipe/actions";

export const metadata = { title: "Meu perfil" };

export default async function PerfilPage() {
  const { profile } = await getSessao();
  return (
    <>
      <Cabecalho titulo="Meu perfil" subtitulo={`${ROTULOS.cargo[profile.cargo]} · ${profile.email ?? ""}`} />
      <Secao titulo="Dados pessoais e senha" className="max-w-2xl">
        <FormAcao acao={atualizarPerfil}>
          <Campo rotulo="Nome" className="sm:col-span-2">
            <input name="nome" defaultValue={profile.nome} required className="campo" />
          </Campo>
          <Campo rotulo="Telefone">
            <input name="telefone" defaultValue={profile.telefone ?? ""} className="campo" />
          </Campo>
          <Campo rotulo="Nova senha (opcional)">
            <input name="senha" type="password" minLength={8} autoComplete="new-password" className="campo" />
          </Campo>
        </FormAcao>
      </Secao>
    </>
  );
}
