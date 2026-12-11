"""Cliente mínimo da API REST do Supabase (PostgREST) com o token do usuário."""

from __future__ import annotations

from typing import Any

import httpx
from fastapi import HTTPException

from . import config


class Supabase:
    def __init__(self, token: str):
        self.token = token
        self.http = httpx.AsyncClient(
            base_url=f"{config.SUPABASE_URL}/rest/v1",
            headers={
                "apikey": config.SUPABASE_KEY,
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            },
            timeout=30,
        )

    async def fechar(self):
        await self.http.aclose()

    @staticmethod
    def _checar(r: httpx.Response):
        if r.is_error:
            try:
                msg = r.json().get("message") or r.text
            except ValueError:
                msg = r.text
            status = 403 if r.status_code in (401, 403) or "row-level security" in msg else 400
            raise HTTPException(status, f"Banco de dados: {msg}")

    async def select(self, tabela: str, params: dict[str, Any] | None = None) -> list[dict]:
        r = await self.http.get(f"/{tabela}", params=params or {})
        self._checar(r)
        return r.json()

    async def um(self, tabela: str, params: dict[str, Any]) -> dict | None:
        linhas = await self.select(tabela, {**params, "limit": 1})
        return linhas[0] if linhas else None

    async def inserir(self, tabela: str, dados: dict | list[dict]) -> list[dict]:
        r = await self.http.post(f"/{tabela}", json=dados, headers={"Prefer": "return=representation"})
        self._checar(r)
        return r.json()

    async def atualizar(self, tabela: str, filtros: dict[str, Any], dados: dict) -> list[dict]:
        r = await self.http.patch(f"/{tabela}", params=filtros, json=dados, headers={"Prefer": "return=representation"})
        self._checar(r)
        return r.json()

    async def apagar(self, tabela: str, filtros: dict[str, Any]) -> None:
        r = await self.http.delete(f"/{tabela}", params=filtros)
        self._checar(r)


def em(valores) -> str:
    """Filtro PostgREST `in.(...)`."""
    return "in.(" + ",".join(str(v) for v in valores) + ")"
