from __future__ import annotations

from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..auth import Usuario, usuario_financeiro, usuario_logado
from ..calculos import aluguel_pro_rata, calcular_encargos, dia_no_mes, dinheiro, primeiro_dia, ultimo_dia
from ..supabase import em

router = APIRouter(prefix="/cobrancas", tags=["Cobranças"])


def competencia_de(texto: str) -> date:
    try:
        ano, mes = texto[:7].split("-")
        return date(int(ano), int(mes), 1)
    except (ValueError, IndexError):
        raise HTTPException(422, "Competência inválida. Use AAAA-MM.")


async def categoria_id(db, nome: str) -> str | None:
    c = await db.um("categorias", {"nome": f"eq.{nome}", "select": "id"})
    return c["id"] if c else None


class Gerar(BaseModel):
    competencia: str = Field(description="AAAA-MM")
    contrato_id: str | None = None


@router.post("/gerar")
async def gerar(dados: Gerar, u: Usuario = Depends(usuario_financeiro)):
    """Gera as cobranças do mês para os contratos ativos (não duplica)."""
    comp = competencia_de(dados.competencia)
    ini, fim = primeiro_dia(comp), ultimo_dia(comp)

    filtros = {
        "select": "*,imovel:imoveis(codigo,valor_condominio,valor_iptu_mensal)",
        "status": "eq.ativo",
        "data_inicio": f"lte.{fim.isoformat()}",
    }
    if dados.contrato_id:
        filtros["id"] = f"eq.{dados.contrato_id}"
    contratos = await u.db.select("contratos", filtros)
    if not contratos:
        return {"geradas": 0, "ignoradas": 0, "mensagem": "Nenhum contrato ativo neste mês."}

    ids = [c["id"] for c in contratos]
    existentes = await u.db.select("cobrancas", {"select": "contrato_id", "competencia": f"eq.{comp.isoformat()}", "contrato_id": em(ids)})
    ja_tem = {c["contrato_id"] for c in existentes}
    lancs = await u.db.select(
        "lancamentos",
        {
            "select": "*",
            "contrato_id": em(ids),
            "destino": "eq.inquilino",
            "cobranca_id": "is.null",
            "competencia": f"lte.{fim.isoformat()}",
            "order": "competencia",
        },
    )

    geradas, total = 0, Decimal("0.00")
    for c in contratos:
        if c["id"] in ja_tem:
            continue
        itens: list[dict] = []
        inicio = date.fromisoformat(c["data_inicio"])
        aluguel = aluguel_pro_rata(c["valor_aluguel"], inicio, comp)
        if aluguel > 0:
            desc = f"Aluguel {comp.month:02d}/{comp.year}"
            if aluguel != dinheiro(c["valor_aluguel"]):
                desc += " (proporcional)"
            itens.append({"tipo": "aluguel", "descricao": desc, "valor": aluguel, "repassar": True})
        im = c.get("imovel") or {}
        if c["cobrar_condominio"] and im.get("valor_condominio"):
            itens.append({"tipo": "condominio", "descricao": "Condomínio", "valor": dinheiro(im["valor_condominio"]), "repassar": True})
        if c["cobrar_iptu"] and im.get("valor_iptu_mensal"):
            itens.append({"tipo": "iptu", "descricao": "IPTU", "valor": dinheiro(im["valor_iptu_mensal"]), "repassar": True})
        if dinheiro(c["valor_seguro_incendio"]) > 0:
            itens.append({"tipo": "seguro", "descricao": "Seguro incêndio", "valor": dinheiro(c["valor_seguro_incendio"]), "repassar": False})
        meus_lancs = [l for l in lancs if l["contrato_id"] == c["id"]]
        for l in meus_lancs:
            sinal = Decimal(1) if l["natureza"] == "debito" else Decimal(-1)
            itens.append(
                {
                    "tipo": "outros" if sinal > 0 else "desconto",
                    "descricao": l["descricao"] + (f" ({l['parcela']})" if l.get("parcela") else ""),
                    "valor": sinal * dinheiro(l["valor"]),
                    "repassar": bool(l["repassar"]),
                    "lancamento_id": l["id"],
                }
            )
        if not itens:
            continue
        valor = sum((i["valor"] for i in itens), Decimal("0.00"))
        cob = (
            await u.db.inserir(
                "cobrancas",
                {
                    "contrato_id": c["id"],
                    "competencia": comp.isoformat(),
                    "vencimento": dia_no_mes(comp, c["dia_vencimento"]).isoformat(),
                    "valor": str(valor),
                },
            )
        )[0]
        await u.db.inserir("cobranca_itens", [{**i, "valor": str(i["valor"]), "cobranca_id": cob["id"]} for i in itens])
        if meus_lancs:
            await u.db.atualizar("lancamentos", {"id": em([l["id"] for l in meus_lancs])}, {"cobranca_id": cob["id"]})
        geradas += 1
        total += valor

    return {
        "geradas": geradas,
        "ignoradas": len(ja_tem),
        "total": str(total),
        "mensagem": f"{geradas} cobrança(s) gerada(s)" + (f"; {len(ja_tem)} já existiam" if ja_tem else "") + ".",
    }


async def carregar(u: Usuario, cobranca_id: str) -> dict:
    cob = await u.db.um(
        "cobrancas",
        {"id": f"eq.{cobranca_id}", "select": "*,contrato:contratos(codigo,multa_atraso,juros_mes,desconto_pontualidade,inquilino_id)"},
    )
    if not cob:
        raise HTTPException(404, "Cobrança não encontrada.")
    return cob


@router.get("/{cobranca_id}/calculo")
async def calculo(cobranca_id: str, data: date | None = None, u: Usuario = Depends(usuario_logado)):
    """Valor atualizado da cobrança na data informada (multa, juros, desconto)."""
    cob = await carregar(u, cobranca_id)
    c = cob["contrato"]
    e = calcular_encargos(
        cob["valor"], date.fromisoformat(cob["vencimento"]), data or date.today(), c["multa_atraso"], c["juros_mes"], c["desconto_pontualidade"]
    )
    return {"dias_atraso": e.dias_atraso, "valor": cob["valor"], "multa": str(e.multa), "juros": str(e.juros), "desconto": str(e.desconto), "total": str(e.total)}


class Baixa(BaseModel):
    data_pagamento: date
    valor_pago: Decimal | None = None
    conta_id: str | None = None
    forma_pagamento: str | None = "boleto"
    observacoes: str | None = None


@router.post("/{cobranca_id}/baixar")
async def baixar(cobranca_id: str, dados: Baixa, u: Usuario = Depends(usuario_financeiro)):
    """Registra o pagamento da cobrança e lança a entrada no caixa."""
    cob = await carregar(u, cobranca_id)
    if cob["status"] != "aberta":
        raise HTTPException(409, "Esta cobrança não está em aberto.")
    c = cob["contrato"]
    e = calcular_encargos(
        cob["valor"], date.fromisoformat(cob["vencimento"]), dados.data_pagamento, c["multa_atraso"], c["juros_mes"], c["desconto_pontualidade"]
    )
    valor_pago = dinheiro(dados.valor_pago) if dados.valor_pago is not None else e.total
    atualizado = await u.db.atualizar(
        "cobrancas",
        {"id": f"eq.{cobranca_id}", "status": "eq.aberta"},
        {
            "status": "paga",
            "data_pagamento": dados.data_pagamento.isoformat(),
            "valor_pago": str(valor_pago),
            "multa": str(e.multa),
            "juros": str(e.juros),
            "desconto": str(e.desconto),
            "forma_pagamento": dados.forma_pagamento,
            "conta_id": dados.conta_id,
            "observacoes": dados.observacoes or cob.get("observacoes"),
        },
    )
    if not atualizado:
        raise HTTPException(409, "A cobrança foi alterada por outra pessoa. Atualize a página.")
    await u.db.inserir(
        "movimentos",
        {
            "tipo": "receita",
            "descricao": f"Cobrança nº {cob['numero']} — contrato {c['codigo']}",
            "valor": str(valor_pago),
            "valor_pago": str(valor_pago),
            "vencimento": cob["vencimento"],
            "data_pagamento": dados.data_pagamento.isoformat(),
            "status": "pago",
            "categoria_id": await categoria_id(u.db, "Aluguéis recebidos (terceiros)"),
            "conta_id": dados.conta_id,
            "pessoa_id": c["inquilino_id"],
            "contrato_id": cob["contrato_id"],
            "cobranca_id": cobranca_id,
        },
    )
    return {"ok": True, "valor_pago": str(valor_pago), "multa": str(e.multa), "juros": str(e.juros), "desconto": str(e.desconto)}


@router.post("/{cobranca_id}/estornar")
async def estornar(cobranca_id: str, u: Usuario = Depends(usuario_financeiro)):
    """Desfaz a baixa (só se o repasse ainda não foi gerado)."""
    cob = await carregar(u, cobranca_id)
    if cob["status"] != "paga":
        raise HTTPException(409, "Só é possível estornar cobranças pagas.")
    if cob["repasse_gerado"]:
        raise HTTPException(409, "O repasse desta cobrança já foi gerado. Cancele o repasse antes de estornar.")
    await u.db.apagar("movimentos", {"cobranca_id": f"eq.{cobranca_id}"})
    await u.db.atualizar(
        "cobrancas",
        {"id": f"eq.{cobranca_id}"},
        {"status": "aberta", "data_pagamento": None, "valor_pago": None, "multa": 0, "juros": 0, "desconto": 0, "conta_id": None},
    )
    return {"ok": True}


@router.post("/{cobranca_id}/cancelar")
async def cancelar(cobranca_id: str, u: Usuario = Depends(usuario_financeiro)):
    """Cancela uma cobrança em aberto; os lançamentos voltam para a próxima."""
    cob = await carregar(u, cobranca_id)
    if cob["status"] != "aberta":
        raise HTTPException(409, "Só é possível cancelar cobranças em aberto.")
    await u.db.atualizar("lancamentos", {"cobranca_id": f"eq.{cobranca_id}"}, {"cobranca_id": None})
    await u.db.atualizar("cobranca_itens", {"cobranca_id": f"eq.{cobranca_id}"}, {"lancamento_id": None})
    await u.db.atualizar("cobrancas", {"id": f"eq.{cobranca_id}"}, {"status": "cancelada"})
    return {"ok": True}
