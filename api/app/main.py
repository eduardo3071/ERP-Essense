"""API do ERP Essense (FastAPI).

Concentra as regras financeiras da administração de locação: geração de
cobranças, baixa com multa e juros, repasses aos proprietários, reajustes
por índice e relatórios. O cadastro (pessoas, imóveis, contratos) é feito
pelo frontend direto no Supabase; o RLS do banco vale para os dois.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import config
from .routers import cobrancas, reajustes, relatorios, repasses

app = FastAPI(
    title="ERP Essense — API",
    version="1.0.0",
    description="Regras financeiras do ERP da Essense Negócios Imobiliários.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type"],
)

app.include_router(cobrancas.router)
app.include_router(repasses.router)
app.include_router(reajustes.router)
app.include_router(relatorios.router)


@app.get("/saude", tags=["Sistema"])
def saude():
    return {"ok": True, "supabase_configurado": bool(config.SUPABASE_URL and config.SUPABASE_KEY)}
