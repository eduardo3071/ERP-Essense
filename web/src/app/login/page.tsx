import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, erro } = await searchParams;
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-verde-900 p-12 text-white lg:flex">
        <img src="/brand/logo-horizontal-branco.png" alt="Essense Negócios Imobiliários" className="h-16 w-auto self-start" />
        <div className="relative z-10 max-w-md">
          <p className="text-sm tracking-[0.3em] text-cobre uppercase">ERP Essense</p>
          <h1 className="mt-4 text-4xl leading-tight font-light">
            Administração de imóveis com <span className="font-medium text-cobre">precisão</span> do contrato ao repasse.
          </h1>
          <p className="mt-4 text-white/70">Contratos, cobranças, repasses, financeiro e relatórios da Essense em um só lugar.</p>
        </div>
        <img
          src="/brand/isotipo-dourado.png"
          alt=""
          aria-hidden
          className="pointer-events-none absolute -right-24 -bottom-24 w-[28rem] opacity-[0.08]"
        />
        <p className="relative z-10 text-xs text-white/40">© {new Date().getFullYear()} Essense Negócios Imobiliários</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <img src="/brand/logo-vertical.png" alt="Essense Negócios Imobiliários" className="mx-auto mb-10 h-28 w-auto lg:hidden" />
          <h2 className="text-2xl font-medium text-verde-900">Boas-vindas!</h2>
          <LoginForm next={typeof next === "string" ? next : "/"} erroInicial={typeof erro === "string" ? erro : undefined} />
        </div>
      </section>
    </main>
  );
}
