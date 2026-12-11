import Link from "next/link";
import { getSessao } from "@/lib/auth";
import { Cabecalho, Secao, Selo, Vazio, corStatusContrato } from "@/components/ui";
import { ROTULOS, documento, enderecoCurto, limparBusca } from "@/lib/format";

export const metadata = { title: "Busca" };

export default async function BuscaPage({ searchParams }: PageProps<"/busca">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? limparBusca(sp.q) : "";
  if (!q) return <Vazio titulo="Digite algo na busca" texto="Nome, CPF/CNPJ, código ou endereço." />;
  const { supabase } = await getSessao();
  const digitos = q.replace(/\D/g, "");

  const [{ data: pessoas }, { data: imoveis }, { data: contratos }] = await Promise.all([
    supabase
      .from("pessoas")
      .select("id, nome, cpf_cnpj, papeis")
      .or(`nome.ilike.%${q}%,email.ilike.%${q}%${digitos.length >= 3 ? `,cpf_cnpj.ilike.%${digitos}%` : ""}`)
      .limit(20),
    supabase.from("imoveis").select("id, codigo, endereco, numero, complemento, bairro").or(`codigo.ilike.%${q}%,endereco.ilike.%${q}%,bairro.ilike.%${q}%,condominio_nome.ilike.%${q}%`).limit(20),
    supabase.from("contratos").select("id, codigo, status, inquilino:pessoas!contratos_inquilino_id_fkey(nome)").ilike("codigo", `%${q}%`).limit(20),
  ]);
  const nada = !pessoas?.length && !imoveis?.length && !contratos?.length;

  return (
    <>
      <Cabecalho titulo={`Busca: “${q}”`} />
      {nada ? (
        <Vazio titulo="Nada encontrado" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <Secao titulo={`Pessoas (${pessoas?.length ?? 0})`}>
            <ul className="divide-y divide-black/5 text-sm">
              {pessoas?.map((p) => (
                <li key={p.id} className="py-2">
                  <Link href={`/pessoas/${p.id}`} className="link">
                    {p.nome}
                  </Link>
                  <span className="block text-xs text-grafite/55">
                    {documento(p.cpf_cnpj)} · {(p.papeis as (keyof typeof ROTULOS.papel)[]).map((x) => ROTULOS.papel[x]).join(", ")}
                  </span>
                </li>
              ))}
            </ul>
          </Secao>
          <Secao titulo={`Imóveis (${imoveis?.length ?? 0})`}>
            <ul className="divide-y divide-black/5 text-sm">
              {imoveis?.map((i) => (
                <li key={i.id} className="py-2">
                  <Link href={`/imoveis/${i.id}`} className="link">
                    {i.codigo}
                  </Link>{" "}
                  {enderecoCurto(i)}
                </li>
              ))}
            </ul>
          </Secao>
          <Secao titulo={`Contratos (${contratos?.length ?? 0})`}>
            <ul className="divide-y divide-black/5 text-sm">
              {contratos?.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2">
                  <Link href={`/contratos/${c.id}`} className="link">
                    {c.codigo} · {(c.inquilino as unknown as { nome: string } | null)?.nome}
                  </Link>
                  <Selo cor={corStatusContrato[c.status as keyof typeof corStatusContrato]}>{ROTULOS.statusContrato[c.status as keyof typeof ROTULOS.statusContrato]}</Selo>
                </li>
              ))}
            </ul>
          </Secao>
        </div>
      )}
    </>
  );
}
