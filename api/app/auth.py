"""Autenticação: valida o token do Supabase e carrega o perfil do usuário."""

from __future__ import annotations

from dataclasses import dataclass

import httpx
from fastapi import Depends, Header, HTTPException

from . import config
from .supabase import Supabase

FINANCEIRO = {"admin", "gerente", "financeiro"}


@dataclass
class Usuario:
    id: str
    nome: str
    cargo: str
    db: Supabase

    @property
    def financeiro(self) -> bool:
        return self.cargo in FINANCEIRO


async def usuario_logado(authorization: str = Header(default="")):
    if not config.SUPABASE_URL or not config.SUPABASE_KEY:
        raise HTTPException(500, "API sem SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY configurados.")
    token = authorization.removeprefix("Bearer ").strip()
    if not token:
        raise HTTPException(401, "Faça login para continuar.")

    async with httpx.AsyncClient(timeout=15) as http:
        r = await http.get(
            f"{config.SUPABASE_URL}/auth/v1/user",
            headers={"apikey": config.SUPABASE_KEY, "Authorization": f"Bearer {token}"},
        )
    if r.status_code != 200:
        raise HTTPException(401, "Sessão expirada. Entre novamente.")
    user_id = r.json()["id"]

    db = Supabase(token)
    try:
        perfil = await db.um("profiles", {"id": f"eq.{user_id}", "select": "nome,cargo,ativo"})
        if not perfil or not perfil["ativo"]:
            raise HTTPException(403, "Seu acesso ainda não foi aprovado por um administrador.")
        yield Usuario(user_id, perfil["nome"], perfil["cargo"], db)
    finally:
        await db.fechar()


async def usuario_financeiro(u: Usuario = Depends(usuario_logado)) -> Usuario:
    if not u.financeiro:
        raise HTTPException(403, "Apenas administradores, gerentes e o financeiro podem fazer isso.")
    return u
