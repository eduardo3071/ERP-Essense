"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { X } from "lucide-react";
import type { Estado } from "@/lib/estado";

export function BotaoEnviar({ children, className = "btn-primario", pendente = "Salvando…" }: { children: ReactNode; className?: string; pendente?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending}>
      {pending ? pendente : children}
    </button>
  );
}

const JanelaCtx = createContext<{ fechar: () => void } | null>(null);

/** Botão que abre um formulário em janela (modal). */
export function Janela({
  botao,
  titulo,
  children,
  classeBotao = "btn-primario",
  largura = "max-w-2xl",
  abertaInicial = false,
}: {
  botao: ReactNode;
  titulo: string;
  children: ReactNode;
  classeBotao?: string;
  largura?: string;
  abertaInicial?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [aberta, setAberta] = useState(abertaInicial);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (aberta && !d.open) d.showModal();
    if (!aberta && d.open) d.close();
  }, [aberta]);

  return (
    <JanelaCtx.Provider value={{ fechar: () => setAberta(false) }}>
      <button type="button" className={classeBotao} onClick={() => setAberta(true)}>
        {botao}
      </button>
      <dialog
        ref={ref}
        onClose={() => setAberta(false)}
        onClick={(e) => e.target === ref.current && setAberta(false)}
        className={`m-auto w-[calc(100%-2rem)] ${largura} rounded-2xl bg-white p-0 text-left shadow-2xl backdrop:bg-verde-900/40 backdrop:backdrop-blur-sm`}
      >
        {/* Só monta o conteúdo aberto: cada abertura começa com o formulário limpo. */}
        {aberta && (
          <div className="max-h-[85vh] overflow-y-auto p-6">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-medium text-verde-900">{titulo}</h2>
              <button type="button" aria-label="Fechar" onClick={() => setAberta(false)} className="rounded-lg p-1 hover:bg-nevoa">
                <X size={18} />
              </button>
            </div>
            {children}
          </div>
        )}
      </dialog>
    </JanelaCtx.Provider>
  );
}

export function Mensagem({ estado }: { estado?: Estado }) {
  if (!estado) return null;
  return (
    <>
      {estado.ok && <p className="rounded-xl bg-verde-100 px-3 py-2 text-sm text-verde-900">{estado.ok}</p>}
      {estado.erro && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
    </>
  );
}

/**
 * Formulário ligado a uma Server Action que devolve { ok } ou { erro }.
 * Dentro de uma Janela, fecha sozinho quando dá certo; com erro, mostra a
 * mensagem e mantém a janela aberta.
 */
export function FormAcao({
  acao,
  children,
  botao = "Salvar",
  pendente = "Salvando…",
  className = "grid gap-4 sm:grid-cols-2",
  classeBotao = "btn-primario",
  confirmar,
}: {
  acao: (estado: Estado, form: FormData) => Promise<Estado>;
  children?: ReactNode;
  botao?: ReactNode;
  pendente?: string;
  className?: string;
  classeBotao?: string;
  confirmar?: string;
}) {
  const [estado, executar, emAndamento] = useActionState(acao, {});
  const janela = useContext(JanelaCtx);
  useEffect(() => {
    if (estado.ok && janela) janela.fechar();
  }, [estado, janela]);

  return (
    <form
      action={executar}
      className={className}
      onSubmit={(e) => {
        if (confirmar && !confirm(confirmar)) e.preventDefault();
      }}
    >
      {children}
      <div className="col-span-full space-y-2">
        <Mensagem estado={estado} />
        <button className={classeBotao} disabled={emAndamento}>
          {emAndamento ? pendente : botao}
        </button>
      </div>
    </form>
  );
}

/** Botão que pede confirmação antes de enviar o formulário. */
export function BotaoConfirmar({ children, mensagem, className = "btn-perigo btn-sm" }: { children: ReactNode; mensagem: string; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!confirm(mensagem)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

/** Select que envia o formulário assim que muda (filtros). */
export function SelectAuto(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}

/** Input que envia o formulário assim que muda (filtros de mês/data). */
export function InputAuto(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} onChange={(e) => e.currentTarget.value && e.currentTarget.form?.requestSubmit()} />;
}

export function BotaoImprimir({ children = "Imprimir" }: { children?: ReactNode }) {
  return (
    <button type="button" className="btn-secundario print:hidden" onClick={() => window.print()}>
      {children}
    </button>
  );
}
