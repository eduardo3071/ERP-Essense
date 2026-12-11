"use server";

import { exigirAdmin, getSessao } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { texto } from "@/lib/format";
import { checar, executar, type Estado } from "@/lib/estado";

const CARGOS = ["admin", "gerente", "financeiro", "operacional"];
const cargoValido = (v: FormDataEntryValue | null) => (CARGOS.includes(String(v)) ? String(v) : "operacional");

export async function criarUsuario(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    await exigirAdmin();
    const admin = createAdminClient();
    const email = String(f.get("email") ?? "").trim().toLowerCase();
    const senha = String(f.get("senha") ?? "");
    if (senha.length < 8) throw new Error("A senha provisória precisa ter ao menos 8 caracteres.");
    const { data, error } = await admin.auth.admin.createUser({ email, password: senha, email_confirm: true, user_metadata: { nome: texto(f.get("nome")) } });
    if (error) throw new Error(error.message.includes("already") ? "Já existe um usuário com este e-mail." : error.message);
    checar(
      await admin
        .from("profiles")
        .update({ nome: texto(f.get("nome")) ?? email, telefone: texto(f.get("telefone")), cargo: cargoValido(f.get("cargo")), ativo: true })
        .eq("id", data.user.id),
    );
    return `Usuário ${email} criado e liberado. Envie a senha provisória para a pessoa; ela pode trocá-la em Meu perfil.`;
  }, ["/equipe"]);
}

export async function atualizarMembro(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase, user } = await exigirAdmin();
    const id = String(f.get("id"));
    if (id === user.id) throw new Error("Você não pode alterar o seu próprio cargo ou status.");
    checar(await supabase.from("profiles").update({ cargo: cargoValido(f.get("cargo")), ativo: f.get("ativo") === "on" }).eq("id", id));
    return "Usuário atualizado.";
  }, ["/equipe"]);
}

export async function aprovarMembro(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirAdmin();
    checar(await supabase.from("profiles").update({ ativo: true, cargo: cargoValido(f.get("cargo")) }).eq("id", String(f.get("id"))));
    return "Acesso liberado.";
  }, ["/equipe"]);
}

export async function recusarMembro(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    await exigirAdmin();
    const id = String(f.get("id"));
    const admin = createAdminClient();
    const { data } = await admin.from("profiles").select("ativo").eq("id", id).maybeSingle();
    if (data?.ativo) throw new Error("Este usuário já está ativo. Desative-o na lista em vez de excluir.");
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw new Error(error.message);
    return "Solicitação recusada e conta excluída.";
  }, ["/equipe"]);
}

export async function atualizarPerfil(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase, user } = await getSessao();
    checar(await supabase.from("profiles").update({ nome: texto(f.get("nome")) ?? "", telefone: texto(f.get("telefone")) }).eq("id", user.id));
    const senha = String(f.get("senha") ?? "");
    if (senha) {
      if (senha.length < 8) throw new Error("A nova senha precisa ter ao menos 8 caracteres.");
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) throw new Error(error.message);
    }
    return senha ? "Perfil e senha atualizados." : "Perfil atualizado.";
  }, ["/perfil"]);
}
