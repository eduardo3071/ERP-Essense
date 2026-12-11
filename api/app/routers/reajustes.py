from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..auth import Usuario, usuario_financeiro, usuario_logado
from ..calculos import acumulado, aniversario_reajuste, aplicar_reajuste, meses_do_indice, ultimo_dia
from ..supabase import em
from .cobrancas import competencia_de

router = APIRouter(prefix="/reajustes", tags=["Reajustes"])


async def calcular(db, contrato: dict) -> dict:
    data = aniversario_reajuste(date.fromisoformat(contrato["data_inicio"]), date.fromisoformat(contrato["ultimo_reajuste"]) if contrato.get("ultimo_reajuste") else None)
    indice = contrato["indice_reajuste"]
    base = {"contrato_id": contrato["id"], "data_reajuste": data.isoformat(), "indice": indice, "valor_atual": contrato["valor_aluguel"]}
    if indice in ("FIXO", "NENHUM"):
        return {**base, "percentual": None, "valor_novo": None, "faltam": [], "aviso": "Contrato sem índice: informe o percentual manualmente."}
    meses = meses_do_indice(data)
    linhas = await db.select("indices", {"select": "competencia,percentual", "indice": f"eq.{indice}", "competencia": em([m.isoformat() for m in meses])})
    valores = {l["competencia"]: l["percentual"] for l in linhas}
    faltam = [m.strftime("%m/%Y") for m in meses if m.isoformat() not in valores]
    if faltam:
        return {**base, "percentual": None, "valor_novo": None, "faltam": faltam, "aviso": f"Faltam índices {indice} de: {', '.join(faltam)}."}
    pct = acumulado([valores[m.isoformat()] for m in meses])
    return {**base, "percentual": str(pct), "valor_novo": str(aplicar_reajuste(contrato["valor_aluguel"], pct)), "faltam": [], "aviso": None}


@router.get("/pendentes")
async def pendentes(competencia: str, u: Usuario = Depends(usuario_logado)):
    """Contratos ativos com aniversário de reajuste até o fim do mês informado."""
    comp = competencia_de(competencia)
    contratos = await u.db.select(
        "contratos",
        {
            "select": "id,codigo,data_inicio,ultimo_reajuste,indice_reajuste,valor_aluguel,inquilino:pessoas(nome),imovel:imoveis(codigo,endereco,numero)",
            "status": "eq.ativo",
            "order": "data_inicio",
        },
    )
    resultado = []
    for c in contratos:
        ult = date.fromisoformat(c["ultimo_reajuste"]) if c.get("ultimo_reajuste") else None
        data = aniversario_reajuste(date.fromisoformat(c["data_inicio"]), ult)
        if data <= ultimo_dia(comp):
            resultado.append({**c, **(await calcular(u.db, c)), "atrasado": data < comp})
    return resultado


class Aplicar(BaseModel):
    contrato_id: str
    percentual: Decimal | None = None  # vazio = usa o índice do contrato
    data_reajuste: date | None = None


@router.post("/aplicar")
async def aplicar(dados: Aplicar, u: Usuario = Depends(usuario_financeiro)):
    c = await u.db.um("contratos", {"id": f"eq.{dados.contrato_id}", "select": "*"})
    if not c:
        raise HTTPException(404, "Contrato não encontrado.")
    calc = await calcular(u.db, c)
    if dados.percentual is not None:
        pct = Decimal(str(dados.percentual))
        indice = c["indice_reajuste"] if calc["percentual"] is not None and Decimal(calc["percentual"]) == pct else "MANUAL"
    elif calc["percentual"] is not None:
        pct, indice = Decimal(calc["percentual"]), c["indice_reajuste"]
    else:
        raise HTTPException(422, calc["aviso"] or "Informe o percentual do reajuste.")
    data = dados.data_reajuste or date.fromisoformat(calc["data_reajuste"])
    novo = aplicar_reajuste(c["valor_aluguel"], pct)
    await u.db.inserir(
        "reajustes",
        {
            "contrato_id": c["id"],
            "data_reajuste": data.isoformat(),
            "indice": indice,
            "percentual": str(pct),
            "valor_anterior": str(c["valor_aluguel"]),
            "valor_novo": str(novo),
        },
    )
    await u.db.atualizar("contratos", {"id": f"eq.{c['id']}"}, {"valor_aluguel": str(novo), "ultimo_reajuste": data.isoformat()})
    return {"ok": True, "percentual": str(pct), "valor_anterior": str(c["valor_aluguel"]), "valor_novo": str(novo)}
