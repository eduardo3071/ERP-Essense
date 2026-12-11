import Link from "next/link";
import { LogOut, Search } from "lucide-react";
import { getSessao } from "@/lib/auth";
import { ROTULOS } from "@/lib/format";
import { sair } from "../login/actions";
import { Menu } from "./menu";

export default async function ErpLayout({ children }: LayoutProps<"/">) {
  const { profile, isAdmin } = await getSessao();
  const iniciais = profile.nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");

  return (
    <div className="flex min-h-screen">
      <Menu isAdmin={isAdmin} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-4 border-b border-black/5 bg-fundo/90 px-4 pl-16 backdrop-blur lg:px-8 print:hidden">
          <form action="/busca" className="relative w-full max-w-md">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-grafite/40" />
            <input name="q" placeholder="Buscar pessoa, imóvel ou contrato…" className="campo pl-9" aria-label="Busca geral" />
          </form>
          <div className="ml-auto flex items-center gap-3">
            <Link href="/perfil" className="flex items-center gap-3 rounded-xl px-2 py-1 hover:bg-white">
              <span className="grid size-9 place-items-center rounded-full bg-cobre text-sm font-medium text-white">{iniciais || "?"}</span>
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-sm font-medium">{profile.nome}</span>
                <span className="block text-xs text-grafite/50">{ROTULOS.cargo[profile.cargo]}</span>
              </span>
            </Link>
            <form action={sair}>
              <button className="rounded-xl p-2 text-grafite/60 hover:bg-white hover:text-grafite" title="Sair" aria-label="Sair">
                <LogOut size={18} />
              </button>
            </form>
          </div>
        </header>
        <main className="flex-1 p-4 lg:p-8 print:p-0">{children}</main>
      </div>
    </div>
  );
}
