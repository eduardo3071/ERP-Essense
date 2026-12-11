# ERP Essense Imóveis

ERP próprio da **Essense Negócios Imobiliários** para administração de imóveis e locação: do cadastro do contrato até a cobrança do inquilino, o repasse ao proprietário, o financeiro da imobiliária e os relatórios fiscais.

| Pasta       | O que é                                                                    |
| ----------- | -------------------------------------------------------------------------- |
| `web/`      | Frontend em **Next.js** (telas, login, cadastros)                          |
| `api/`      | API em **Python + FastAPI** (cálculos financeiros, repasses e relatórios)  |
| `supabase/` | `schema.sql`: banco de dados, regras de acesso (RLS) e dados iniciais      |

## Módulos

- **Painel**: contratos ativos, recebido no mês, inadimplência, repasses pendentes, vencimentos, contratos terminando e manutenções.
- **Pessoas**: proprietários, inquilinos, fiadores e fornecedores (PF/PJ), com endereço e dados bancários/Pix para repasse.
- **Imóveis**: carteira administrada, com vários proprietários por imóvel e a parte (%) de cada um.
- **Contratos de locação**: prazo, vencimento, dia de repasse, taxas de administração e intermediação, multa, juros, desconto de pontualidade, garantia (fiador, caução, seguro fiança, título), índice de reajuste, condomínio/IPTU/seguro na fatura, lançamentos avulsos (inclusive parcelados) e encerramento ou rescisão.
- **Cobranças**: geração mensal em lote (aluguel proporcional no 1º mês), baixa com multa e juros calculados na hora, estorno, cancelamento, fatura e recibo para impressão.
- **Repasses**: cálculo automático por cobrança paga (aluguel + encargos − taxa − despesas do proprietário), divisão entre coproprietários, pagamento individual ou em lote, demonstrativo para impressão.
- **Reajustes**: contratos com aniversário no mês, acumulado de 12 meses do índice (IGP-M, IPCA, INPC, IVAR), tabela de índices e histórico.
- **Manutenções**: ordens de serviço; o custo é lançado para o proprietário (repasse), o inquilino (fatura) ou a imobiliária (conta a pagar).
- **Financeiro**: contas a pagar e a receber, contas fixas repetidas, extrato, contas bancárias com saldo, transferências e plano de contas.
- **Relatórios**: DRE da imobiliária, fluxo de caixa realizado e previsto, inadimplência com valor atualizado (e cobrança por WhatsApp), extrato do proprietário e base da DIMOB (CSV).
- **Equipe**: quem usa **Solicitar acesso** no login fica pendente até um administrador aprovar. Os cargos são Administrador, Gerente, Financeiro e Operacional.

Identidade visual: cores oficiais (#0B3D34, #2A5546, #343739, #BF8858, #E7E7E7), fonte PGF Now e escala visual de 112,5%.

## 1. Banco de dados (Supabase, projeto `ERP-Essense`)

1. No Supabase, abra **SQL Editor > New query**, cole o conteúdo de `supabase/schema.sql` e clique em **Run**. O arquivo pode ser rodado de novo sem perder dados.
2. Em **Authentication > Sign In / Providers > Email**, deixe o cadastro por e-mail ligado (é o que permite o "Solicitar acesso").
3. Em **Authentication > URL Configuration**, cadastre o endereço do ERP (ex.: `http://localhost:3000` e o domínio de produção) em *Site URL* e *Redirect URLs*.
4. O **primeiro usuário** criado vira administrador ativo. Os seguintes entram inativos até alguém aprová-los na tela **Equipe**.

## 2. API em Python (`api/`)

Precisa do Python 3.12 ou mais novo.

```powershell
cd api
python -m venv .venv
.venv\Scripts\pip install -r requirements-dev.txt
copy .env.example .env   # preencha SUPABASE_URL e SUPABASE_PUBLISHABLE_KEY
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

A documentação interativa fica em `http://localhost:8000/docs`. Para rodar os testes dos cálculos: `.venv\Scripts\python -m pytest`.

A API usa o **login do próprio usuário** (o token do Supabase) em cada chamada, então as regras de acesso do banco valem também para ela. Não é preciso guardar a Secret key na API.

## 3. Frontend (`web/`)

```powershell
cd web
npm install
copy .env.example .env.local   # preencha as chaves do Supabase e ERP_API_URL
npm run dev
```

Acesse `http://localhost:3000`.

| Variável                               | Onde encontrar                                                                    |
| -------------------------------------- | --------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase > Project Settings > API                                                 |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys (`sb_publishable_…`)                       |
| `SUPABASE_SECRET_KEY`                  | Opcional, só no servidor. Permite criar usuários já liberados na tela Equipe      |
| `ERP_API_URL`                          | Endereço da API Python (ex.: `http://localhost:8000`)                             |

## Publicação

- **Frontend**: Vercel, com *Root Directory* = `web` e as variáveis acima.
- **API**: qualquer serviço que rode Python, como Render, Railway, Fly.io ou um servidor próprio. O comando de início é `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, com `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` e `CORS_ORIGINS` (domínio do ERP). Depois, aponte `ERP_API_URL` do frontend para ela.

## Fluxo do mês

1. **Cobranças > Gerar cobranças** do mês.
2. Ao receber, **Baixar** cada cobrança. Multa, juros e desconto são calculados pela data do pagamento.
3. **Repasses > Gerar repasses** cria o repasse de cada cobrança paga.
4. Pague os repasses (individualmente ou marcando vários de uma vez).
5. No mês do aniversário, lance os índices em **Reajustes** e aplique.
6. Acompanhe o **Painel**, a **Inadimplência** e o **DRE**.
