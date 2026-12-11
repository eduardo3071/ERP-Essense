from datetime import date
from decimal import Decimal as D

from app.calculos import (
    acumulado,
    aluguel_pro_rata,
    aniversario_reajuste,
    aplicar_reajuste,
    calcular_encargos,
    calcular_repasses,
    data_prevista_repasse,
    meses_do_indice,
    ratear,
)


def test_pro_rata_mes_cheio_e_parcial():
    assert aluguel_pro_rata(3000, date(2026, 1, 1), date(2026, 3, 1)) == D("3000.00")
    # Entrou dia 21 de abril (30 dias): 10 dias de ocupação.
    assert aluguel_pro_rata(3000, date(2026, 4, 21), date(2026, 4, 1)) == D("1000.00")
    # Ainda não começou.
    assert aluguel_pro_rata(3000, date(2026, 5, 1), date(2026, 4, 1)) == D("0.00")


def test_encargos_em_dia_com_desconto():
    e = calcular_encargos(2000, date(2026, 3, 10), date(2026, 3, 10), 10, 1, 100)
    assert (e.dias_atraso, e.multa, e.juros, e.desconto, e.total) == (0, D("0.00"), D("0.00"), D("100.00"), D("1900.00"))


def test_encargos_vencimento_no_fim_de_semana():
    # 10/01/2026 é sábado: pagar na segunda (12) não gera encargos.
    e = calcular_encargos(1000, date(2026, 1, 10), date(2026, 1, 12), 10, 1)
    assert e.total == D("1000.00")


def test_encargos_atraso():
    # 15 dias de atraso: multa 10% + juros 1% a.m. pro rata (0,5%).
    e = calcular_encargos(2000, date(2026, 3, 10), date(2026, 3, 25), 10, 1, 100)
    assert e.dias_atraso == 15
    assert e.multa == D("200.00")
    assert e.juros == D("10.00")
    assert e.desconto == D("0.00")
    assert e.total == D("2210.00")


def test_ratear_fecha_centavos():
    partes = ratear(D("100.00"), [D("33.333"), D("33.333"), D("33.334")])
    assert sum(partes) == D("100.00")


def _itens():
    return [
        {"tipo": "aluguel", "descricao": "Aluguel", "valor": "2000.00", "repassar": True},
        {"tipo": "iptu", "descricao": "IPTU", "valor": "150.00", "repassar": True},
        {"tipo": "seguro", "descricao": "Seguro incêndio", "valor": "30.00", "repassar": False},
    ]


def test_repasse_simples():
    [r] = calcular_repasses(
        itens=_itens(),
        multa=0,
        juros=0,
        desconto=0,
        taxa_adm_pct=10,
        taxa_intermediacao_pct=0,
        primeira_cobranca=False,
        lancamentos_proprietario=[{"descricao": "Conserto", "valor": "80.00", "natureza": "debito"}],
        proprietarios=[{"pessoa_id": "p1", "percentual": 100}],
    )
    assert r.valor_bruto == D("2150.00")
    assert r.taxa_administracao == D("200.00")
    assert r.deducoes == D("80.00")
    assert r.valor_liquido == D("1870.00")


def test_repasse_primeiro_aluguel_com_intermediacao_e_dois_donos():
    rs = calcular_repasses(
        itens=_itens(),
        multa=0,
        juros=0,
        desconto=0,
        taxa_adm_pct=10,
        taxa_intermediacao_pct=100,
        primeira_cobranca=True,
        lancamentos_proprietario=[],
        proprietarios=[{"pessoa_id": "a", "percentual": 50}, {"pessoa_id": "b", "percentual": 50}],
    )
    assert [r.taxa_administracao for r in rs] == [D("0.00"), D("0.00")]
    assert sum(r.taxa_intermediacao for r in rs) == D("2000.00")
    assert sum(r.valor_liquido for r in rs) == D("150.00")


def test_repasse_inclui_multa_e_juros():
    [r] = calcular_repasses(
        itens=_itens()[:1],
        multa="200.00",
        juros="10.00",
        desconto=0,
        taxa_adm_pct=10,
        taxa_intermediacao_pct=0,
        primeira_cobranca=False,
        lancamentos_proprietario=[],
        proprietarios=[{"pessoa_id": "p1", "percentual": 100}],
    )
    assert r.valor_liquido == D("2010.00")


def test_data_prevista_repasse():
    assert data_prevista_repasse(date(2026, 3, 12), 15) == date(2026, 3, 15)
    assert data_prevista_repasse(date(2026, 3, 20), 15) == date(2026, 4, 15)
    assert data_prevista_repasse(date(2026, 3, 20), None, 5) == date(2026, 3, 25)


def test_reajuste():
    assert aniversario_reajuste(date(2025, 3, 10), None) == date(2026, 3, 10)
    assert aniversario_reajuste(date(2024, 3, 10), date(2025, 3, 10)) == date(2026, 3, 10)
    meses = meses_do_indice(date(2026, 3, 10))
    assert meses[0] == date(2025, 3, 1) and meses[-1] == date(2026, 2, 1) and len(meses) == 12
    assert acumulado([1] * 12) == D("12.6825")
    assert aplicar_reajuste(2000, D("4.5")) == D("2090.00")
    assert aplicar_reajuste(2000, D("-1.2")) == D("2000.00")
