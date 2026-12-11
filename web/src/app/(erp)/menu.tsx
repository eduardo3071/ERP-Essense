"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  LayoutDashboard,
  Users,
  Building2,
  FileSignature,
  Receipt,
  HandCoins,
  TrendingUp,
  Wrench,
  Wallet,
  Landmark,
  BarChart3,
  UserCog,
  Settings,
  Menu as IconeMenu,
  X,
  type LucideIcon,
} from "lucide-react";

type Item = { href: string; rotulo: string; icone: LucideIcon };

const GRUPOS: { titulo?: string; itens: Item[]; financeiro?: boolean; admin?: boolean }[] = [
  { itens: [{ href: "/", rotulo: "Painel", icone: LayoutDashboard }] },
  {
    titulo: "Cadastros",
    itens: [
      { href: "/pessoas", rotulo: "Pessoas", icone: Users },
      { href: "/imoveis", rotulo: "Imóveis", icone: Building2 },
    ],
  },
  {
    titulo: "Locação",
    itens: [
      { href: "/contratos", rotulo: "Contratos", icone: FileSignature },
      { href: "/cobrancas", rotulo: "Cobranças", icone: Receipt },
      { href: "/repasses", rotulo: "Repasses", icone: HandCoins },
      { href: "/reajustes", rotulo: "Reajustes", icone: TrendingUp },
      { href: "/manutencoes", rotulo: "Manutenções", icone: Wrench },
    ],
  },
  {
    titulo: "Financeiro",
    itens: [
      { href: "/financeiro", rotulo: "Contas a pagar e receber", icone: Wallet },
      { href: "/financeiro/contas", rotulo: "Contas bancárias", icone: Landmark },
      { href: "/relatorios", rotulo: "Relatórios", icone: BarChart3 },
    ],
  },
  {
    titulo: "Administração",
    admin: true,
    itens: [
      { href: "/equipe", rotulo: "Equipe", icone: UserCog },
      { href: "/configuracoes", rotulo: "Configurações", icone: Settings },
    ],
  },
];

const TODOS = GRUPOS.flatMap((g) => g.itens.map((i) => i.href));

export function Menu({ isAdmin }: { isAdmin: boolean }) {
  const path = usePathname();
  const [aberto, setAberto] = useState(false);
  // Ativo = o item cujo endereço é o prefixo mais longo da página atual.
  const melhor = TODOS.filter((h) => (h === "/" ? path === "/" : path === h || path.startsWith(`${h}/`))).sort((a, b) => b.length - a.length)[0];

  const conteudo = (
    <>
      <Link href="/" className="mb-6 block px-2 pt-2">
        <img src="/brand/logo-horizontal-branco.png" alt="Essense Negócios Imobiliários" className="h-11 w-auto" />
        <span className="mt-2 block text-[0.625rem] tracking-[0.3em] text-cobre uppercase">ERP · Administração</span>
      </Link>
      <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto pb-4">
        {GRUPOS.filter((g) => !g.admin || isAdmin).map((g, n) => (
          <div key={n}>
            {g.titulo && <p className="mt-5 mb-1 px-3 text-[0.625rem] tracking-[0.2em] text-white/35 uppercase">{g.titulo}</p>}
            {g.itens.map(({ href, rotulo, icone: Icone }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setAberto(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors ${
                  melhor === href ? "bg-white/10 font-medium text-white" : "text-white/65 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icone size={18} className={melhor === href ? "text-cobre" : ""} />
                {rotulo}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </>
  );

  return (
    <>
      <button
        className="fixed top-3 left-3 z-40 rounded-xl bg-verde-900 p-2 text-white shadow lg:hidden print:hidden"
        aria-label="Abrir menu"
        onClick={() => setAberto(true)}
      >
        <IconeMenu size={20} />
      </button>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-verde-900 p-4 lg:flex print:!hidden">{conteudo}</aside>
      {aberto && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <aside className="flex w-72 flex-col bg-verde-900 p-4">
            <button className="mb-2 self-end text-white/70" aria-label="Fechar menu" onClick={() => setAberto(false)}>
              <X size={20} />
            </button>
            {conteudo}
          </aside>
          <div className="flex-1 bg-black/40" onClick={() => setAberto(false)} />
        </div>
      )}
    </>
  );
}
