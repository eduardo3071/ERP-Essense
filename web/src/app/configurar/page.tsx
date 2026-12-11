import { supabaseConfigurado } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const metadata = { title: "Configuração inicial" };

export default function Configurar() {
  if (supabaseConfigurado()) redirect("/");
  return (
    <main className="mx-auto max-w-2xl p-8">
      <img src="/brand/logo-horizontal.png" alt="Essense" className="mb-8 h-14 w-auto" />
      <div className="card p-8">
        <h1 className="text-2xl font-medium text-verde-900">Falta conectar o banco de dados</h1>
        <p className="mt-2 text-grafite/70">
          O ERP usa o Supabase. Cadastre as variáveis de ambiente abaixo (no arquivo <code>web/.env.local</code> ou no Vercel em
          Settings → Environment Variables) e recarregue a página.
        </p>
        <ol className="mt-6 list-decimal space-y-3 pl-5 text-sm">
          <li>No Supabase, abra <b>SQL Editor</b> e rode o arquivo <code>supabase/schema.sql</code> do repositório.</li>
          <li>
            Em <b>Project Settings → API Keys</b>, copie a URL para <code>NEXT_PUBLIC_SUPABASE_URL</code>, a <b>Publishable key</b> para{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> e a <b>Secret key</b> para <code>SUPABASE_SECRET_KEY</code>.
          </li>
          <li>Em <b>Authentication → Users</b>, crie o primeiro usuário: ele vira administrador automaticamente.</li>
        </ol>
      </div>
    </main>
  );
}
