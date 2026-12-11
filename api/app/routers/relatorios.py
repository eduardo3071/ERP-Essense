from __future__ import annotations

import csv
import io
from collections import defaultdict
from datetime import date
from decimal import Decimal

from fastapi import APIRouter, Depends
from fastapi.responses import Response

from ..auth import Usuario, usuario_logado
from ..calculos import calcular_encargos, dinheiro
from ..supabase import em

router = APIRouter(prefix="/relatorios", tags=["Relatórios"])
ZERO = Decimal("0.00")


@router.get("/dre")
async def dre(inicio: date, fim: date, u: Usuario = Depends(usuario_logado)):
    """Demonstrativo de resultado (regime de caixa) da imobiliária.
    Aluguéis de terceiros e repasses ficam fora; a taxa de administração e a de
    intermediação entram como receita quando o repasse é pago."""
    movs = await u.db.select(
        "movimentos",
        {
            "select": "tipo,valor,valor_pago,categoria:categorias(nome,grupo,transitoria)",
            "status": "eq.pago",
            "and": f"(data_pagamento.gte.{inicio.isoformat()},data_pagamento.lte.{fim.isoformat()})",
        },
    )
    receitas: dict[str, Decimal] = defaultdict(lambda: ZERO)
    despesas: dict[str, Decimal] = defaultdict(lambda: ZERO)
    for m in movs:
        cat = m.get("categoria") or {"nome": "Sem categoria", "transitoria": False}
        if cat["transitoria"]:
            continue
        v = dinheiro(m["valor_pago"] if m["valor_pago"] is not None else m["valor"])
        (receitas if m["tipo"] == "receita" else despesas)[cat["nome"]] += v

    reps = await u.db.select(
        "repasses",
        {"select": "taxa_administracao,taxa_intermediacao", "status": "eq.pago", "and": f"(data_pagamento.gte.{inicio.isoformat()},data_pagamento.lte.{fim.isoformat()})"},
    )
    adm = sum((dinheiro(r["taxa_administracao"]) for r in reps), ZERO)
    inter = sum((dinheiro(r["taxa_intermediacao"]) for r in reps), ZERO)
    if adm:
        receitas["Taxa de administração"] += adm
    if inter:
        receitas["Taxa de intermediação"] += inter

    tr, td = sum(receitas.values(), ZERO), sum(despesas.values(), ZERO)
    ordenar = lambda d: [{"categoria": k, "valor": str(v)} for k, v in sorted(d.items(), key=lambda x: -x[1])]
    return {
        "inicio": inicio.isoformat(),
        "fim": fim.isoformat(),
        "receitas": ordenar(receitas),
        "despesas": ordenar(despesas),
        "total_receitas": str(tr),
        "total_despesas": str(td),
        "resultado": str(tr - td),
    }


@router.get("/inadimplencia")
async def inadimplencia(data: date | None = None, u: Usuario = Depends(usuario_logado)):
    """Cobranças vencidas e não pagas, com valor atualizado (multa e juros)."""
    hoje = data or date.today()
    cobs = await u.db.select(
        "cobrancas",
        {
            "select": "id,numero,competencia,vencimento,valor,contrato:contratos(id,codigo,multa_atraso,juros_mes,inquilino:pessoas(nome,celular,telefone,email),imovel:imoveis(codigo,endereco,numero,bairro))",
            "status": "eq.aberta",
            "vencimento": f"lt.{hoje.isoformat()}",
            "order": "vencimento",
        },
    )
    linhas, total, total_atualizado = [], ZERO, ZERO
    for c in cobs:
        ct = c["contrato"]
        e = calcular_encargos(c["valor"], date.fromisoformat(c["vencimento"]), hoje, ct["multa_atraso"], ct["juros_mes"])
        if e.dias_atraso <= 0:
            continue
        total += dinheiro(c["valor"])
        total_atualizado += e.total
        linhas.append({**c, "dias_atraso": e.dias_atraso, "multa": str(e.multa), "juros": str(e.juros), "atualizado": str(e.total)})
    faixas = {"1 a 30 dias": ZERO, "31 a 60 dias": ZERO, "61 a 90 dias": ZERO, "Mais de 90 dias": ZERO}
    for l in linhas:
        d, v = l["dias_atraso"], dinheiro(l["valor"])
        chave = "1 a 30 dias" if d <= 30 else "31 a 60 dias" if d <= 60 else "61 a 90 dias" if d <= 90 else "Mais de 90 dias"
        faixas[chave] += v
    return {
        "data": hoje.isoformat(),
        "cobrancas": linhas,
        "total": str(total),
        "total_atualizado": str(total_atualizado),
        "faixas": [{"faixa": k, "valor": str(v)} for k, v in faixas.items()],
    }


@router.get("/fluxo-caixa")
async def fluxo_caixa(inicio: date, fim: date, u: Usuario = Depends(usuario_logado)):
    """Entradas e saídas por mês: realizado (pago) e previsto (em aberto)."""
    periodo = f"(%s.gte.{inicio.isoformat()},%s.lte.{fim.isoformat()})"
    pagos = await u.db.select("movimentos", {"select": "tipo,valor,valor_pago,data_pagamento", "status": "eq.pago", "and": periodo % ("data_pagamento", "data_pagamento")})
    abertos = await u.db.select("movimentos", {"select": "tipo,valor,vencimento", "status": "eq.aberto", "and": periodo % ("vencimento", "vencimento")})
    cobs = await u.db.select("cobrancas", {"select": "valor,vencimento", "status": "eq.aberta", "and": periodo % ("vencimento", "vencimento")})
    reps = await u.db.select("repasses", {"select": "valor_liquido,data_prevista", "status": "eq.pendente", "and": periodo % ("data_prevista", "data_prevista")})

    meses: dict[str, dict[str, Decimal]] = defaultdict(lambda: {"entradas": ZERO, "saidas": ZERO, "entradas_previstas": ZERO, "saidas_previstas": ZERO})
    for m in pagos:
        v = dinheiro(m["valor_pago"] if m["valor_pago"] is not None else m["valor"])
        meses[m["data_pagamento"][:7]]["entradas" if m["tipo"] == "receita" else "saidas"] += v
    for m in abertos:
        meses[m["vencimento"][:7]]["entradas_previstas" if m["tipo"] == "receita" else "saidas_previstas"] += dinheiro(m["valor"])
    for c in cobs:
        meses[c["vencimento"][:7]]["entradas_previstas"] += dinheiro(c["valor"])
    for r in reps:
        if r["data_prevista"]:
            meses[r["data_prevista"][:7]]["saidas_previstas"] += dinheiro(r["valor_liquido"])
    return [
        {"mes": k, **{c: str(v) for c, v in val.items()}, "saldo": str(val["entradas"] - val["saidas"]), "saldo_previsto": str(val["entradas_previstas"] - val["saidas_previstas"])}
        for k, val in sorted(meses.items())
    ]


@router.get("/extrato-proprietario")
async def extrato_proprietario(pessoa_id: str, inicio: date, fim: date, u: Usuario = Depends(usuario_logado)):
    pessoa = await u.db.um("pessoas", {"id": f"eq.{pessoa_id}", "select": "id,nome,cpf_cnpj,banco,agencia,conta,chave_pix"})
    reps = await u.db.select(
        "repasses",
        {
            "select": "*,contrato:contratos(codigo,imovel:imoveis(codigo,endereco,numero,bairro),inquilino:pessoas(nome))",
            "proprietario_id": f"eq.{pessoa_id}",
            "status": "neq.cancelado",
            "and": f"(competencia.gte.{inicio.replace(day=1).isoformat()},competencia.lte.{fim.isoformat()})",
            "order": "competencia",
        },
    )
    soma = lambda campo: str(sum((dinheiro(r[campo]) for r in reps), ZERO))
    return {
        "proprietario": pessoa,
        "repasses": reps,
        "totais": {c: soma(c) for c in ("valor_bruto", "taxa_administracao", "taxa_intermediacao", "deducoes", "creditos", "valor_liquido")},
    }


@router.get("/dimob")
async def dimob(ano: int, formato: str = "json", u: Usuario = Depends(usuario_logado)):
    """Base para a DIMOB: aluguéis pagos no ano por contrato e proprietário,
    com as comissões (taxas) retidas. Serve para conferência e para preencher o
    programa da Receita; não é o arquivo no layout oficial."""
    reps = await u.db.select(
        "repasses",
        {
            "select": "valor_bruto,taxa_administracao,taxa_intermediacao,percentual,cobranca:cobrancas(data_pagamento),"
            "proprietario:pessoas(nome,cpf_cnpj),contrato:contratos(codigo,data_inicio,inquilino:pessoas(nome,cpf_cnpj),imovel:imoveis(endereco,numero,complemento,bairro,cidade,uf,cep))",
            "status": "neq.cancelado",
        },
    )
    linhas: dict[tuple, dict] = {}
    for r in reps:
        pag = (r.get("cobranca") or {}).get("data_pagamento") or ""
        if not pag.startswith(str(ano)):
            continue
        ct, pr = r["contrato"], r["proprietario"]
        chave = (ct["codigo"], pr["cpf_cnpj"] or pr["nome"])
        if chave not in linhas:
            im = ct["imovel"]
            linhas[chave] = {
                "contrato": ct["codigo"],
                "data_contrato": ct["data_inicio"],
                "proprietario": pr["nome"],
                "cpf_cnpj_proprietario": pr["cpf_cnpj"] or "",
                "inquilino": ct["inquilino"]["nome"],
                "cpf_cnpj_inquilino": ct["inquilino"]["cpf_cnpj"] or "",
                "endereco": f"{im['endereco']}, {im.get('numero') or 's/n'} {im.get('complemento') or ''} — {im.get('bairro') or ''}, {im.get('cidade') or ''}/{im.get('uf') or ''}".strip(),
                "cep": im.get("cep") or "",
                "meses": {m: {"aluguel": ZERO, "comissao": ZERO} for m in range(1, 13)},
            }
        mes = int(pag[5:7])
        linhas[chave]["meses"][mes]["aluguel"] += dinheiro(r["valor_bruto"])
        linhas[chave]["meses"][mes]["comissao"] += dinheiro(r["taxa_administracao"]) + dinheiro(r["taxa_intermediacao"])

    dados = []
    for l in linhas.values():
        meses = l.pop("meses")
        l["total_aluguel"] = str(sum((m["aluguel"] for m in meses.values()), ZERO))
        l["total_comissao"] = str(sum((m["comissao"] for m in meses.values()), ZERO))
        l["mensal"] = [{"mes": k, "aluguel": str(v["aluguel"]), "comissao": str(v["comissao"])} for k, v in meses.items()]
        dados.append(l)

    if formato == "csv":
        buf = io.StringIO()
        w = csv.writer(buf, delimiter=";")
        cab = ["Contrato", "Data do contrato", "Proprietário", "CPF/CNPJ proprietário", "Inquilino", "CPF/CNPJ inquilino", "Endereço", "CEP"]
        for m in range(1, 13):
            cab += [f"Aluguel {m:02d}", f"Comissão {m:02d}"]
        w.writerow(cab + ["Total aluguel", "Total comissão"])
        br = lambda v: str(v).replace(".", ",")
        for l in dados:
            linha = [l["contrato"], l["data_contrato"], l["proprietario"], l["cpf_cnpj_proprietario"], l["inquilino"], l["cpf_cnpj_inquilino"], l["endereco"], l["cep"]]
            for m in l["mensal"]:
                linha += [br(m["aluguel"]), br(m["comissao"])]
            w.writerow(linha + [br(l["total_aluguel"]), br(l["total_comissao"])])
        return Response(
            "﻿" + buf.getvalue(),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="dimob-{ano}.csv"'},
        )
    return dados


@router.get("/painel")
async def painel(u: Usuario = Depends(usuario_logado)):
    """Números do painel inicial."""
    hoje = date.today()
    ini_mes = hoje.replace(day=1).isoformat()
    contratos = await u.db.select("contratos", {"select": "valor_aluguel", "status": "eq.ativo"})
    abertas = await u.db.select("cobrancas", {"select": "valor,vencimento", "status": "eq.aberta"})
    vencidas = [c for c in abertas if c["vencimento"] < hoje.isoformat()]
    recebido_mes = await u.db.select("cobrancas", {"select": "valor_pago", "status": "eq.paga", "data_pagamento": f"gte.{ini_mes}"})
    rep_pend = await u.db.select("repasses", {"select": "valor_liquido", "status": "eq.pendente"})
    reps_mes = await u.db.select("repasses", {"select": "taxa_administracao,taxa_intermediacao", "status": "neq.cancelado", "created_at": f"gte.{ini_mes}"})
    soma = lambda linhas, campo: str(sum((dinheiro(l[campo]) for l in linhas), ZERO))
    return {
        "contratos_ativos": len(contratos),
        "carteira_mensal": soma(contratos, "valor_aluguel"),
        "cobrancas_abertas": len(abertas),
        "valor_aberto": soma(abertas, "valor"),
        "cobrancas_vencidas": len(vencidas),
        "valor_vencido": soma(vencidas, "valor"),
        "recebido_mes": soma(recebido_mes, "valor_pago"),
        "repasses_pendentes": len(rep_pend),
        "valor_repasses_pendentes": soma(rep_pend, "valor_liquido"),
        "receita_taxas_mes": str(sum((dinheiro(r["taxa_administracao"]) + dinheiro(r["taxa_intermediacao"]) for r in reps_mes), ZERO)),
    }
