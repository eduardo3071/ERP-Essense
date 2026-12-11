import os
from pathlib import Path

from dotenv import load_dotenv

# Uso local: lê api/.env, de onde quer que a API seja iniciada.
# Na hospedagem (Vercel) não há .env: as variáveis vêm do painel.
load_dotenv(Path(__file__).resolve().parent.parent / ".env")


def _env(*nomes: str, padrao: str = "") -> str:
    for n in nomes:
        v = os.getenv(n)
        if v:
            return v.strip()
    return padrao


# Mesmas chaves do frontend. A Publishable key basta: a API age com o login
# do usuário (o token dele), então o RLS do Supabase continua valendo.
SUPABASE_URL = _env("SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_URL").rstrip("/")
SUPABASE_KEY = _env(
    "SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
)

# Origens do navegador autorizadas (o frontend chama a API pelo servidor,
# então normalmente só o próprio domínio do ERP precisa estar aqui).
CORS_ORIGINS = [o.strip() for o in _env("CORS_ORIGINS", padrao="http://localhost:3000").split(",") if o.strip()]
