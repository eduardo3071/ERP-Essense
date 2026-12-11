import Link from "next/link";
import type { ReactNode } from "react";

export function Cabecalho({ titulo, subtitulo, acoes, voltar }: { titulo: ReactNode; subtitulo?: ReactNode; acoes?: ReactNode; voltar?: { href: string; rotulo: string } }) {
  return (
    <div className="mb-6 print:hidden">
      {voltar && (
        <Link href={voltar.href} className="mb-2 inline-block text-sm text-grafite/55 hover:text-verde-700">
          ← {voltar.rotulo}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium text-verde-900">{titulo}</h1>
          {subtitulo && <p className="mt-1 text-sm text-grafite/60">{subtitulo}</p>}
        </div>
        {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
      </div>
    </div>
  );
}

const CORES: Record<string, string> = {
  verde: "bg-verde-100 text-verde-900",
  cobre: "bg-cobre-100 text-cobre-600",
  cinza: "bg-nevoa text-grafite",
  vermelho: "bg-red-50 text-red-700",
  azul: "bg-sky-50 text-sky-800",
  amarelo: "bg-amber-50 text-amber-800",
  escuro: "bg-verde-900 text-white",
};

export function Selo({ children, cor = "cinza" }: { children: ReactNode; cor?: keyof typeof CORES | string }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${CORES[cor] ?? CORES.cinza}`}>
      {children}
    </span>
  );
}

export const corStatusImovel = { disponivel: "verde", locado: "escuro", vendido: "cobre", inativo: "cinza" } as const;
export const corStatusContrato = { em_elaboracao: "amarelo", ativo: "verde", encerrado: "cinza", rescindido: "vermelho" } as const;
export const corStatusCobranca = { aberta: "azul", paga: "verde", cancelada: "cinza" } as const;
export const corStatusRepasse = { pendente: "amarelo", pago: "verde", cancelado: "cinza" } as const;
export const corStatusMovimento = { aberto: "azul", pago: "verde", cancelado: "cinza" } as const;
export const corPrioridade = { baixa: "cinza", media: "azul", alta: "amarelo", urgente: "vermelho" } as const;
export const corStatusChamado = { aberto: "azul", em_andamento: "amarelo", concluido: "verde", cancelado: "cinza" } as const;
export const corPapel = { proprietario: "cobre", inquilino: "verde", fiador: "azul", fornecedor: "cinza" } as const;

export function Indicador({ rotulo, valor, detalhe, href, destaque }: { rotulo: string; valor: ReactNode; detalhe?: ReactNode; href?: string; destaque?: "vermelho" | "cobre" }) {
  const corValor = destaque === "vermelho" ? "text-red-700" : destaque === "cobre" ? "text-cobre-600" : "text-verde-900";
  const corpo = (
    <div className="card h-full p-5 transition-shadow hover:shadow-md">
      <p className="text-xs font-medium tracking-wide text-grafite/60 uppercase">{rotulo}</p>
      <p className={`mt-2 text-2xl font-medium tabular-nums ${corValor}`}>{valor}</p>
      {detalhe && <p className="mt-1 text-xs text-grafite/60">{detalhe}</p>}
    </div>
  );
  return href ? <Link href={href}>{corpo}</Link> : corpo;
}

export function Vazio({ titulo, texto, acao }: { titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center justify-center px-6 py-14 text-center">
      <img src="/brand/isotipo-verde.png" alt="" aria-hidden className="mb-4 h-12 w-auto opacity-30" />
      <p className="font-medium text-verde-900">{titulo}</p>
      {texto && <p className="mt-1 max-w-md text-sm text-grafite/60">{texto}</p>}
      {acao && <div className="mt-5">{acao}</div>}
    </div>
  );
}

export function Campo({ rotulo, children, className = "", dica }: { rotulo: string; children: ReactNode; className?: string; dica?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="rotulo">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-xs text-grafite/50">{dica}</span>}
    </label>
  );
}

export function Secao({ titulo, acoes, children, className = "" }: { titulo: ReactNode; acoes?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card p-5 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-medium text-verde-900">{titulo}</h2>
        {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
      </div>
      {children}
    </section>
  );
}

export function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-grafite/50">{rotulo}</dt>
      <dd className="mt-0.5 text-sm">{children ?? "—"}</dd>
    </div>
  );
}

export function Aviso({ children, cor = "amarelo" }: { children: ReactNode; cor?: "amarelo" | "vermelho" | "verde" }) {
  const c = { amarelo: "border-amber-200 bg-amber-50 text-amber-900", vermelho: "border-red-200 bg-red-50 text-red-800", verde: "border-verde-100 bg-verde-50 text-verde-900" }[cor];
  return <div className={`mb-6 rounded-2xl border px-4 py-3 text-sm ${c}`}>{children}</div>;
}

/** Abas como links (?aba=...). */
export function Abas({ abas, ativa, base }: { abas: { id: string; rotulo: ReactNode }[]; ativa: string; base: string }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-black/10 print:hidden">
      {abas.map((a) => (
        <Link
          key={a.id}
          href={`${base}${base.includes("?") ? "&" : "?"}aba=${a.id}`}
          className={`-mb-px border-b-2 px-4 py-2 text-sm whitespace-nowrap ${
            a.id === ativa ? "border-cobre font-medium text-verde-900" : "border-transparent text-grafite/60 hover:text-verde-700"
          }`}
        >
          {a.rotulo}
        </Link>
      ))}
    </div>
  );
}

/** Tabela dentro de um cartão com rolagem horizontal. */
export function Tabela({ children }: { children: ReactNode }) {
  return (
    <div className="card overflow-x-auto">
      <table className="tabela">{children}</table>
    </div>
  );
}

/** Cabeçalho para documentos impressos (fatura, recibo, extrato). */
export function TimbreImpressao({ empresa }: { empresa: Record<string, string | null> }) {
  return (
    <div className="mb-6 flex items-start justify-between border-b-2 border-cobre pb-4">
      <img src="/brand/logo-horizontal.png" alt="Essense Negócios Imobiliários" className="h-14 w-auto" />
      <div className="text-right text-xs leading-relaxed text-grafite/70">
        <p className="font-medium text-verde-900">{empresa.empresa_nome}</p>
        {empresa.empresa_cnpj && <p>CNPJ {empresa.empresa_cnpj}</p>}
        {empresa.empresa_creci && <p>CRECI {empresa.empresa_creci}</p>}
        {empresa.empresa_endereco && <p>{empresa.empresa_endereco}</p>}
        {(empresa.empresa_telefone || empresa.empresa_email) && <p>{[empresa.empresa_telefone, empresa.empresa_email].filter(Boolean).join(" · ")}</p>}
      </div>
    </div>
  );
}
