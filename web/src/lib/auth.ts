import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Usuário logado + perfil. Redireciona para o login se não houver sessão. */
export const getSessao = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();

  // Conta criada por "Solicitar acesso" (ou desativada): fica fora do ERP.
  if (!perfil || !perfil.ativo) redirect("/aguardando");

  const isAdmin = perfil.cargo === "admin" || perfil.cargo === "gerente";
  return { supabase, user, profile: perfil, isAdmin, isFinanceiro: isAdmin || perfil.cargo === "financeiro" };
});

export async function exigirAdmin() {
  const s = await getSessao();
  if (!s.isAdmin) throw new Error("Apenas administradores e gerentes podem fazer isso.");
  return s;
}

export async function exigirFinanceiro() {
  const s = await getSessao();
  if (!s.isFinanceiro) throw new Error("Apenas administradores, gerentes e o financeiro podem fazer isso.");
  return s;
}

export const getEquipe = cache(async () => {
  const { supabase } = await getSessao();
  const { data } = await supabase.from("profiles").select("*").order("nome");
  return (data ?? []) as Profile[];
});
