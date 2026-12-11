"use client";

import { useActionState, useState } from "react";
import { entrar, recuperarSenha, solicitarAcesso } from "./actions";

type Modo = "entrar" | "recuperar" | "solicitar";
type Estado = { erro?: string; ok?: string };

const ACOES = { entrar, recuperar: recuperarSenha, solicitar: solicitarAcesso };
const TITULOS: Record<Modo, { botao: string; texto: string }> = {
  entrar: { botao: "Entrar", texto: "Entre com seu e-mail e senha da equipe Essense." },
  recuperar: { botao: "Enviar link de recuperação", texto: "Enviaremos um link para você criar uma nova senha." },
  solicitar: { botao: "Solicitar acesso", texto: "Crie sua conta. Ela será liberada por um administrador da Essense." },
};

function Formulario({ modo, next, erroInicial }: { modo: Modo; next: string; erroInicial?: string }) {
  const [estado, acao, pendente] = useActionState<Estado, FormData>(ACOES[modo], { erro: erroInicial });
  return (
    <form action={acao} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      {modo === "solicitar" && (
        <div>
          <label className="rotulo" htmlFor="nome">Nome completo</label>
          <input id="nome" name="nome" required autoComplete="name" className="campo" />
        </div>
      )}
      <div>
        <label className="rotulo" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" required autoComplete="email" className="campo" placeholder="voce@essenseimoveis.com.br" />
      </div>
      {modo !== "recuperar" && (
        <div>
          <label className="rotulo" htmlFor="senha">{modo === "solicitar" ? "Crie uma senha (mín. 8 caracteres)" : "Senha"}</label>
          <input
            id="senha"
            name="senha"
            type="password"
            required
            minLength={modo === "solicitar" ? 8 : undefined}
            autoComplete={modo === "solicitar" ? "new-password" : "current-password"}
            className="campo"
          />
        </div>
      )}
      {estado?.erro && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{estado.erro}</p>}
      {estado?.ok && <p className="rounded-xl bg-verde-100 px-3 py-2 text-sm text-verde-900">{estado.ok}</p>}
      <button className="btn-primario w-full py-2.5" disabled={pendente}>
        {pendente ? "Aguarde…" : TITULOS[modo].botao}
      </button>
    </form>
  );
}

export function LoginForm({ next, erroInicial }: { next: string; erroInicial?: string }) {
  const [modo, setModo] = useState<Modo>("entrar");
  const link = (m: Modo, texto: string) => (
    <button type="button" onClick={() => setModo(m)} className="text-sm text-verde-700 hover:underline">
      {texto}
    </button>
  );
  return (
    <div>
      <p className="mt-1 mb-8 text-sm text-grafite/60">{TITULOS[modo].texto}</p>
      {/* key: reinicia o formulário (e as mensagens) ao trocar de modo */}
      <Formulario key={modo} modo={modo} next={next} erroInicial={modo === "entrar" ? erroInicial : undefined} />
      <div className="mt-4 flex flex-col items-center gap-2">
        {modo === "entrar" ? (
          <>
            {link("recuperar", "Esqueci minha senha")}
            <p className="text-sm text-grafite/60">
              Ainda não tem acesso?{" "}
              <button type="button" onClick={() => setModo("solicitar")} className="font-medium text-cobre-600 hover:underline">
                Solicitar acesso
              </button>
            </p>
          </>
        ) : (
          link("entrar", "Voltar para o login")
        )}
      </div>
    </div>
  );
}
