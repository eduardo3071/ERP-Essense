"""Regras de cálculo do ERP (funções puras, testadas em tests/test_calculos.py).

Todos os valores monetários usam Decimal com arredondamento de centavos
"meio para cima", como nos boletos bancários.
"""

from __future__ import annotations

import calendar
from dataclasses import dataclass, field
from datetime import date, timedelta
from decimal import ROUND_HALF_UP, Decimal

CENTAVO = Decimal("0.01")
CEM = Decimal(100)


def dinheiro(v) -> Decimal:
    """Converte para Decimal com 2 casas."""
    if v is None:
        return Decimal("0.00")
    return Decimal(str(v)).quantize(CENTAVO, rounding=ROUND_HALF_UP)


def primeiro_dia(d: date) -> date:
    return d.replace(day=1)


def ultimo_dia(d: date) -> date:
    return d.replace(day=calendar.monthrange(d.year, d.month)[1])


def somar_meses(d: date, meses: int) -> date:
    m = d.month - 1 + meses
    ano, mes = d.year + m // 12, m % 12 + 1
    return date(ano, mes, min(d.day, calendar.monthrange(ano, mes)[1]))


def dia_no_mes(competencia: date, dia: int) -> date:
    """Dia `dia` do mês da competência (ajusta 29/30/31 para o último dia)."""
    return competencia.replace(day=min(dia, calendar.monthrange(competencia.year, competencia.month)[1]))


# ---------------------------------------------------------------------------
# Cobrança
# ---------------------------------------------------------------------------


def aluguel_pro_rata(valor_aluguel, data_inicio: date, competencia: date, data_fim: date | None = None) -> Decimal:
    """Aluguel do mês, proporcional aos dias de ocupação no primeiro e no último mês."""
    valor = dinheiro(valor_aluguel)
    ini_mes, fim_mes = primeiro_dia(competencia), ultimo_dia(competencia)
    inicio = max(data_inicio, ini_mes)
    fim = min(data_fim, fim_mes) if data_fim else fim_mes
    if inicio > fim:
        return Decimal("0.00")
    dias_mes = fim_mes.day
    dias = (fim - inicio).days + 1
    if dias >= dias_mes:
        return valor
    return dinheiro(valor * dias / dias_mes)


@dataclass
class Encargos:
    dias_atraso: int
    multa: Decimal
    juros: Decimal
    desconto: Decimal
    total: Decimal


def calcular_encargos(
    valor,
    vencimento: date,
    data_pagamento: date,
    multa_pct,
    juros_mes_pct,
    desconto_pontualidade=0,
) -> Encargos:
    """Multa (uma vez) + juros simples pro rata die (mês de 30 dias) sobre o valor
    da cobrança. Se pago até o vencimento, aplica o desconto de pontualidade.
    Vencimento em sábado/domingo pode ser pago no dia útil seguinte sem encargos."""
    valor = dinheiro(valor)
    limite = vencimento
    while limite.weekday() >= 5:
        limite += timedelta(days=1)

    if data_pagamento <= limite:
        desconto = min(dinheiro(desconto_pontualidade), valor)
        return Encargos(0, Decimal("0.00"), Decimal("0.00"), desconto, valor - desconto)

    dias = (data_pagamento - vencimento).days
    multa = dinheiro(valor * Decimal(str(multa_pct)) / CEM)
    juros = dinheiro(valor * Decimal(str(juros_mes_pct)) / CEM * dias / 30)
    return Encargos(dias, multa, juros, Decimal("0.00"), valor + multa + juros)


# ---------------------------------------------------------------------------
# Repasse
# ---------------------------------------------------------------------------


@dataclass
class ItemRepasse:
    descricao: str
    valor: Decimal  # positivo = crédito ao proprietário, negativo = débito


@dataclass
class Repasse:
    proprietario_id: str
    percentual: Decimal
    valor_bruto: Decimal
    taxa_administracao: Decimal
    taxa_intermediacao: Decimal
    deducoes: Decimal
    creditos: Decimal
    valor_liquido: Decimal
    detalhes: list[ItemRepasse] = field(default_factory=list)


def ratear(total: Decimal, partes: list[Decimal]) -> list[Decimal]:
    """Divide `total` conforme os percentuais, jogando a sobra de centavos na
    primeira parte para que a soma feche exatamente."""
    soma_pct = sum(partes) or CEM
    valores = [dinheiro(total * p / soma_pct) for p in partes]
    if valores:
        valores[0] += dinheiro(total) - sum(valores)
    return valores


def calcular_repasses(
    *,
    itens: list[dict],
    multa,
    juros,
    desconto,
    taxa_adm_pct,
    taxa_intermediacao_pct,
    primeira_cobranca: bool,
    lancamentos_proprietario: list[dict],
    proprietarios: list[dict],
) -> list[Repasse]:
    """Calcula o repasse de uma cobrança paga, por proprietário.

    - Base: itens marcados para repassar + multa + juros − desconto de pontualidade.
    - Taxa de administração: % sobre o aluguel recebido. Na primeira cobrança do
      contrato, se houver taxa de intermediação, ela é cobrada no lugar da de
      administração (prática comum: o 1º aluguel paga a intermediação).
    - Lançamentos do proprietário: débitos (ex.: manutenção) e créditos.
    - Rateio pelos percentuais de cada proprietário do imóvel.
    """
    aluguel = sum((dinheiro(i["valor"]) for i in itens if i["tipo"] == "aluguel"), Decimal("0.00"))
    repassaveis = [i for i in itens if i.get("repassar")]
    bruto = sum((dinheiro(i["valor"]) for i in repassaveis), Decimal("0.00"))
    encargos = dinheiro(multa) + dinheiro(juros) - dinheiro(desconto)
    bruto += encargos

    taxa_inter = Decimal("0.00")
    taxa_adm = Decimal("0.00")
    if primeira_cobranca and Decimal(str(taxa_intermediacao_pct or 0)) > 0:
        taxa_inter = dinheiro(aluguel * Decimal(str(taxa_intermediacao_pct)) / CEM)
    else:
        taxa_adm = dinheiro(aluguel * Decimal(str(taxa_adm_pct or 0)) / CEM)

    deducoes = sum((dinheiro(l["valor"]) for l in lancamentos_proprietario if l["natureza"] == "debito"), Decimal("0.00"))
    creditos = sum((dinheiro(l["valor"]) for l in lancamentos_proprietario if l["natureza"] == "credito"), Decimal("0.00"))

    detalhes_base: list[ItemRepasse] = [ItemRepasse(i["descricao"], dinheiro(i["valor"])) for i in repassaveis]
    if dinheiro(multa) or dinheiro(juros):
        detalhes_base.append(ItemRepasse("Multa e juros por atraso", dinheiro(multa) + dinheiro(juros)))
    if dinheiro(desconto):
        detalhes_base.append(ItemRepasse("Desconto de pontualidade", -dinheiro(desconto)))
    if taxa_adm:
        detalhes_base.append(ItemRepasse(f"Taxa de administração ({Decimal(str(taxa_adm_pct)).normalize()}%)", -taxa_adm))
    if taxa_inter:
        detalhes_base.append(ItemRepasse(f"Taxa de intermediação ({Decimal(str(taxa_intermediacao_pct)).normalize()}%)", -taxa_inter))
    for l in lancamentos_proprietario:
        sinal = -1 if l["natureza"] == "debito" else 1
        detalhes_base.append(ItemRepasse(l["descricao"], sinal * dinheiro(l["valor"])))

    if not proprietarios:
        return []
    pcts = [Decimal(str(p["percentual"])) for p in proprietarios]
    partes = {
        "bruto": ratear(bruto, pcts),
        "adm": ratear(taxa_adm, pcts),
        "inter": ratear(taxa_inter, pcts),
        "ded": ratear(deducoes, pcts),
        "cred": ratear(creditos, pcts),
    }
    soma_pct = sum(pcts)
    resultado = []
    for n, p in enumerate(proprietarios):
        fator = pcts[n] / soma_pct
        liquido = partes["bruto"][n] - partes["adm"][n] - partes["inter"][n] - partes["ded"][n] + partes["cred"][n]
        detalhes = detalhes_base if len(proprietarios) == 1 else [ItemRepasse(d.descricao, dinheiro(d.valor * fator)) for d in detalhes_base]
        resultado.append(
            Repasse(
                proprietario_id=p["pessoa_id"],
                percentual=pcts[n],
                valor_bruto=partes["bruto"][n],
                taxa_administracao=partes["adm"][n],
                taxa_intermediacao=partes["inter"][n],
                deducoes=partes["ded"][n],
                creditos=partes["cred"][n],
                valor_liquido=liquido,
                detalhes=detalhes,
            )
        )
    return resultado


def data_prevista_repasse(data_pagamento: date, dia_repasse: int | None, dias_apos: int = 5) -> date:
    """Data do repasse: no dia fixo do contrato (no mês do pagamento ou no
    seguinte) ou `dias_apos` dias corridos depois do pagamento."""
    if dia_repasse:
        alvo = dia_no_mes(data_pagamento, dia_repasse)
        if alvo < data_pagamento:
            alvo = dia_no_mes(somar_meses(primeiro_dia(data_pagamento), 1), dia_repasse)
        return alvo
    return data_pagamento + timedelta(days=dias_apos)


# ---------------------------------------------------------------------------
# Reajuste
# ---------------------------------------------------------------------------


def aniversario_reajuste(data_inicio: date, ultimo_reajuste: date | None) -> date:
    """Próxima data de reajuste: 12 meses após o último reajuste (ou o início)."""
    return somar_meses(ultimo_reajuste or data_inicio, 12)


def meses_do_indice(data_reajuste: date) -> list[date]:
    """Os 12 meses de índice usados: os 12 meses anteriores ao mês do reajuste
    (ex.: reajuste em março/2027 usa março/2026 a fevereiro/2027)."""
    fim = primeiro_dia(somar_meses(primeiro_dia(data_reajuste), -1))
    return [somar_meses(fim, -k) for k in range(11, -1, -1)]


def acumulado(percentuais: list) -> Decimal:
    """Variação acumulada (composta) de uma série de variações mensais em %."""
    fator = Decimal(1)
    for p in percentuais:
        fator *= Decimal(1) + Decimal(str(p)) / CEM
    return ((fator - 1) * CEM).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def aplicar_reajuste(valor, percentual) -> Decimal:
    """Novo aluguel. Índice negativo (deflação) não reduz o aluguel."""
    pct = max(Decimal(str(percentual)), Decimal(0))
    return dinheiro(dinheiro(valor) * (1 + pct / CEM))
