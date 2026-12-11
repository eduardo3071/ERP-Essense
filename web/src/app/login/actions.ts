"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type Estado = { erro?: string; ok?: string };

export async function entrar(_: Estado, form: FormData): Promise<Estado> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? "").trim(),
    password: String(form.get("senha") ?? ""),
  });
  if (error) return { erro: "E-mail ou senha incorretos." };
  const next = String(form.get("next") ?? "/");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function recuperarSenha(_: Estado, form: FormData): Promise<Estado> {
  const supabase = await createClient();
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  await supabase.auth.resetPasswordForEmail(String(form.get("email") ?? "").trim(), {
    redirectTo: `${origem}/auth/callback?next=/perfil`,
  });
  return { ok: "Se o e-mail estiver cadastrado, você receberá um link para criar uma nova senha." };
}

/**
 * Cadastro feito pela própria pessoa na tela de login.
 * A conta nasce INATIVA (regra do banco) e só entra no ERP depois que um
 * administrador aprovar na tela Equipe.
 */
export async function solicitarAcesso(_: Estado, form: FormData): Promise<Estado> {
  const nome = String(form.get("nome") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (nome.length < 3) return { erro: "Informe o seu nome completo." };
  if (senha.length < 8) return { erro: "A senha precisa ter ao menos 8 caracteres." };

  const supabase = await createClient();
  const h = await headers();
  const origem = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password: senha,
    options: { data: { nome }, emailRedirectTo: `${origem}/auth/callback?next=/aguardando` },
  });
  if (error) {
    if (/registered|exists/i.test(error.message)) return { erro: "Já existe uma conta com este e-mail. Use “Entrar” ou “Esqueci minha senha”." };
    if (/signups? (not allowed|disabled)/i.test(error.message)) return { erro: "O cadastro está desativado. Peça a um administrador para criar o seu usuário." };
    return { erro: error.message };
  }
  // Com confirmação de e-mail ligada no Supabase não há sessão ainda.
  if (!data.session) {
    return { ok: "Solicitação enviada! Confirme o seu e-mail pelo link que enviamos. Depois, um administrador da Essense vai liberar o seu acesso." };
  }
  redirect("/aguardando");
}

export async function sair() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
