from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..auth import Usuario, usuario_financeiro
from ..calculos import calcular_repasses, data_prevista_repasse, dinheiro, ultimo_dia
from ..supabase import em
from .cobrancas import categoria_id, competencia_de

router = APIRouter(prefix="/repasses", tags=["Repasses"])


class Gerar(BaseModel):
    competencia: str | None = None  # AAAA-MM; vazio = todas as cobranças pagas pendentes


async def config_int(db, chave: str, padrao: int) -> int:
    c = await db.um("configuracoes", {"chave": f"eq.{chave}", "select": "valor"})
    try:
        return int(c["valor"]) if c and c["valor"] else padrao
    except ValueError:
        return padrao


@router.post("/gerar")
async def gerar(dados: Gerar, u: Usuario = Depends(usuario_financeiro)):
    """Gera os repasses das cobranças pagas que ainda não foram repassadas."""
    filtros = {
        "select": "*,itens:cobranca_itens(*),contrato:contratos(id,codigo,imovel_id,taxa_administracao,taxa_intermediacao,dia_repasse)",
        "status": "eq.paga",
        "repasse_gerado": "eq.false",
        "order": "data_pagamento",
    }
    if dados.competencia:
        filtros["competencia"] = f"eq.{competencia_de(dados.competencia).isoformat()}"
    cobrancas = await u.db.select("cobrancas", filtros)
    if not cobrancas:
        return {"gerados": 0, "mensagem": "Não há cobranças pagas aguardando repasse."}

    dias_apos = await config_int(u.db, "dias_repasse", 5)
    contrato_ids = list({c["contrato_id"] for c in cobrancas})
    imovel_ids = list({c["contrato"]["imovel_id"] for c in cobrancas})
    donos = await u.db.select("imovel_proprietarios", {"select": "imovel_id,pessoa_id,percentual", "imovel_id": em(imovel_ids), "order": "percentual.desc"})
    # Cobranças anteriores (para saber se é a primeira de cada contrato).
    anteriores = await u.db.select("cobrancas", {"select": "contrato_id,competencia", "contrato_id": em(contrato_ids), "status": "neq.cancelada"})

    gerados, sem_dono, total = 0, [], Decimal("0.00")
    for cob in cobrancas:
        ct = cob["contrato"]
        proprietarios = [d for d in donos if d["imovel_id"] == ct["imovel_id"]]
        if not proprietarios:
            sem_dono.append(ct["codigo"])
            continue
        primeira = not any(a["contrato_id"] == cob["contrato_id"] and a["competencia"] < cob["competencia"] for a in anteriores)
        lancs = await u.db.select(
            "lancamentos",
            {
                "select": "*",
                "contrato_id": f"eq.{cob['contrato_id']}",
                "destino": "eq.proprietario",
                "repasse_id": "is.null",
                "competencia": f"lte.{ultimo_dia(date.fromisoformat(cob['competencia'])).isoformat()}",
            },
        )
        resultado = calcular_repasses(
            itens=cob["itens"],
            multa=cob["multa"],
            juros=cob["juros"],
            desconto=cob["desconto"],
            taxa_adm_pct=ct["taxa_administracao"],
            taxa_intermediacao_pct=ct["taxa_intermediacao"],
            primeira_cobranca=primeira,
            lancamentos_proprietario=lancs,
            proprietarios=proprietarios,
        )
        prevista = data_prevista_repasse(date.fromisoformat(cob["data_pagamento"]), ct.get("dia_repasse"), dias_apos)
        criados = await u.db.inserir(
            "repasses",
            [
                {
                    "proprietario_id": r.proprietario_id,
                    "contrato_id": cob["contrato_id"],
                    "cobranca_id": cob["id"],
                    "competencia": cob["competencia"],
                    "percentual": str(r.percentual),
                    "valor_bruto": str(r.valor_bruto),
                    "taxa_administracao": str(r.taxa_administracao),
                    "taxa_intermediacao": str(r.taxa_intermediacao),
                    "deducoes": str(r.deducoes),
                    "creditos": str(r.creditos),
                    "valor_liquido": str(r.valor_liquido),
                    "data_prevista": prevista.isoformat(),
                    "detalhes": [{"descricao": d.descricao, "valor": str(d.valor)} for d in r.detalhes],
                }
                for r in resultado
            ],
        )
        if lancs:
            await u.db.atualizar("lancamentos", {"id": em([l["id"] for l in lancs])}, {"repasse_id": criados[0]["id"]})
        await u.db.atualizar("cobrancas", {"id": f"eq.{cob['id']}"}, {"repasse_gerado": True})
        gerados += len(criados)
        total += sum((r.valor_liquido for r in resultado), Decimal("0.00"))

    msg = f"{gerados} repasse(s) gerado(s)."
    if sem_dono:
        msg += f" Sem proprietário cadastrado no imóvel: contrato(s) {', '.join(sorted(set(sem_dono)))}."
    return {"gerados": gerados, "total": str(total), "mensagem": msg}


class Pagamento(BaseModel):
    data_pagamento: date
    conta_id: str | None = None
    observacoes: str | None = None


@router.post("/{repasse_id}/pagar")
async def pagar(repasse_id: str, dados: Pagamento, u: Usuario = Depends(usuario_financeiro)):
    rep = await u.db.um("repasses", {"id": f"eq.{repasse_id}", "select": "*,proprietario:pessoas(nome),contrato:contratos(codigo)"})
    if not rep:
        raise HTTPException(404, "Repasse não encontrado.")
    if rep["status"] != "pendente":
        raise HTTPException(409, "Este repasse não está pendente.")
    ok = await u.db.atualizar(
        "repasses",
        {"id": f"eq.{repasse_id}", "status": "eq.pendente"},
        {"status": "pago", "data_pagamento": dados.data_pagamento.isoformat(), "conta_id": dados.conta_id, "observacoes": dados.observacoes},
    )
    if not ok:
        raise HTTPException(409, "O repasse foi alterado por outra pessoa. Atualize a página.")
    liquido = dinheiro(rep["valor_liquido"])
    if liquido > 0:
        await u.db.inserir(
            "movimentos",
            {
                "tipo": "despesa",
                "descricao": f"Repasse nº {rep['numero']} — {rep['proprietario']['nome']} ({(rep.get('contrato') or {}).get('codigo', '')})",
                "valor": str(liquido),
                "valor_pago": str(liquido),
                "vencimento": rep["data_prevista"] or dados.data_pagamento.isoformat(),
                "data_pagamento": dados.data_pagamento.isoformat(),
                "status": "pago",
                "categoria_id": await categoria_id(u.db, "Repasses a proprietários"),
                "conta_id": dados.conta_id,
                "pessoa_id": rep["proprietario_id"],
                "contrato_id": rep["contrato_id"],
                "repasse_id": repasse_id,
            },
        )
    return {"ok": True}


@router.post("/{repasse_id}/cancelar")
async def cancelar(repasse_id: str, u: Usuario = Depends(usuario_financeiro)):
    """Cancela um repasse (pendente ou pago). A cobrança volta a ficar
    disponível para gerar o repasse de novo, e o pagamento sai do caixa."""
    rep = await u.db.um("repasses", {"id": f"eq.{repasse_id}", "select": "*"})
    if not rep:
        raise HTTPException(404, "Repasse não encontrado.")
    if rep["status"] == "cancelado":
        raise HTTPException(409, "Este repasse já está cancelado.")
    await u.db.apagar("movimentos", {"repasse_id": f"eq.{repasse_id}"})
    await u.db.atualizar("repasses", {"id": f"eq.{repasse_id}"}, {"status": "cancelado"})
    if rep["cobranca_id"]:
        # Com vários proprietários, todos os repasses da cobrança são cancelados juntos.
        irmaos = await u.db.select("repasses", {"select": "id", "cobranca_id": f"eq.{rep['cobranca_id']}", "status": "neq.cancelado"})
        for r in irmaos:
            await u.db.apagar("movimentos", {"repasse_id": f"eq.{r['id']}"})
        if irmaos:
            await u.db.atualizar("repasses", {"id": em([r["id"] for r in irmaos])}, {"status": "cancelado"})
        await u.db.atualizar("cobrancas", {"id": f"eq.{rep['cobranca_id']}"}, {"repasse_gerado": False})
        await u.db.atualizar("lancamentos", {"repasse_id": em([repasse_id] + [r["id"] for r in irmaos])}, {"repasse_id": None})
    return {"ok": True}
