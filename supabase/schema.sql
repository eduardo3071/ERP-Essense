-- =====================================================================
-- ERP Essense Imóveis — esquema do banco (Supabase / PostgreSQL)
-- Administração de locação: pessoas, imóveis, contratos, cobranças,
-- repasses, financeiro, reajustes, manutenções e relatórios.
--
-- Rode este arquivo inteiro no Supabase: SQL Editor > New query > Run.
-- Pode ser executado mais de uma vez (idempotente).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Perfis (usuários do ERP)
--   admin       : tudo, inclusive equipe e configurações
--   gerente     : tudo, inclusive equipe
--   financeiro  : cobranças, repasses, contas e relatórios
--   operacional : cadastros, contratos, manutenções (consulta o financeiro)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nome text not null default '',
  email text,
  telefone text,
  cargo text not null default 'operacional' check (cargo in ('admin','gerente','financeiro','operacional')),
  ativo boolean not null default false,
  created_at timestamptz not null default now()
);

-- Cria o perfil quando um usuário é criado no Auth. O primeiro usuário vira
-- administrador ativo; os demais entram INATIVOS ("aguardando aprovação")
-- até um administrador liberar na tela Equipe. Os metadados do cadastro não
-- definem cargo nem status (quem se cadastra pode escrever o que quiser).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare primeiro boolean := not exists (select 1 from public.profiles);
begin
  insert into public.profiles (id, nome, email, cargo, ativo)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nome'), ''), split_part(new.email, '@', 1)),
    new.email,
    case when primeiro then 'admin' else 'operacional' end,
    primeiro
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_member()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo);
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo and cargo in ('admin','gerente'));
$$;

create or replace function public.is_financeiro()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and ativo and cargo in ('admin','gerente','financeiro'));
$$;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------
-- Configurações da empresa (chave/valor)
-- ---------------------------------------------------------------------
create table if not exists public.configuracoes (
  chave text primary key,
  valor text,
  updated_at timestamptz not null default now()
);
insert into public.configuracoes (chave, valor) values
  ('empresa_nome', 'Essense Negócios Imobiliários'),
  ('empresa_cnpj', ''),
  ('empresa_creci', ''),
  ('empresa_endereco', ''),
  ('empresa_telefone', ''),
  ('empresa_email', ''),
  ('multa_padrao', '10'),
  ('juros_padrao', '1'),
  ('taxa_adm_padrao', '10'),
  ('dias_repasse', '5')
on conflict (chave) do nothing;

-- ---------------------------------------------------------------------
-- Pessoas: proprietários, inquilinos, fiadores e fornecedores
-- ---------------------------------------------------------------------
create table if not exists public.pessoas (
  id uuid primary key default gen_random_uuid(),
  tipo_pessoa text not null default 'PF' check (tipo_pessoa in ('PF','PJ')),
  nome text not null,
  cpf_cnpj text,
  rg_ie text,
  email text,
  telefone text,
  celular text,
  data_nascimento date,
  profissao text,
  estado_civil text,
  nacionalidade text default 'Brasileira',
  papeis text[] not null default '{}',
  cep text,
  endereco text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf text,
  banco text,
  agencia text,
  conta text,
  tipo_conta text,
  chave_pix text,
  favorecido text,
  observacoes text,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pessoas_nome_idx on public.pessoas(lower(nome));
create index if not exists pessoas_papeis_idx on public.pessoas using gin(papeis);

-- ---------------------------------------------------------------------
-- Imóveis administrados
-- ---------------------------------------------------------------------
create sequence if not exists public.imoveis_codigo_seq;
create table if not exists public.imoveis (
  id uuid primary key default gen_random_uuid(),
  codigo text unique not null default ('IM' || lpad(nextval('public.imoveis_codigo_seq')::text, 5, '0')),
  tipo text not null default 'Apartamento',
  finalidade text not null default 'residencial' check (finalidade in ('residencial','comercial','misto','rural')),
  status text not null default 'disponivel' check (status in ('disponivel','locado','vendido','inativo')),
  cep text,
  endereco text not null default '',
  numero text,
  complemento text,
  bairro text,
  cidade text,
  uf text,
  condominio_nome text,
  matricula text,
  inscricao_iptu text,
  area_m2 numeric(10,2),
  quartos int,
  vagas int,
  valor_aluguel numeric(14,2),
  valor_venda numeric(14,2),
  valor_condominio numeric(12,2),
  valor_iptu_mensal numeric(12,2),
  taxa_administracao numeric(5,2),
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Um imóvel pode ter vários proprietários, cada um com sua parte (%).
create table if not exists public.imovel_proprietarios (
  id uuid primary key default gen_random_uuid(),
  imovel_id uuid not null references public.imoveis(id) on delete cascade,
  pessoa_id uuid not null references public.pessoas(id) on delete restrict,
  percentual numeric(6,3) not null default 100 check (percentual > 0 and percentual <= 100),
  unique (imovel_id, pessoa_id)
);

-- ---------------------------------------------------------------------
-- Contratos de locação
-- ---------------------------------------------------------------------
create sequence if not exists public.contratos_codigo_seq;
create table if not exists public.contratos (
  id uuid primary key default gen_random_uuid(),
  codigo text unique not null default ('LC' || lpad(nextval('public.contratos_codigo_seq')::text, 5, '0')),
  imovel_id uuid not null references public.imoveis(id) on delete restrict,
  inquilino_id uuid not null references public.pessoas(id) on delete restrict,
  status text not null default 'ativo' check (status in ('em_elaboracao','ativo','encerrado','rescindido')),
  finalidade text not null default 'residencial' check (finalidade in ('residencial','comercial','temporada')),
  data_inicio date not null,
  data_fim date,
  prazo_meses int default 30,
  valor_aluguel numeric(14,2) not null,
  dia_vencimento int not null default 10 check (dia_vencimento between 1 and 31),
  dia_repasse int check (dia_repasse between 1 and 31),
  repasse_garantido boolean not null default false,
  indice_reajuste text not null default 'IGPM' check (indice_reajuste in ('IGPM','IPCA','INPC','IVAR','FIXO','NENHUM')),
  ultimo_reajuste date,
  taxa_administracao numeric(5,2) not null default 10,
  taxa_intermediacao numeric(5,2) not null default 0,
  multa_atraso numeric(5,2) not null default 10,
  juros_mes numeric(5,2) not null default 1,
  desconto_pontualidade numeric(12,2) not null default 0,
  cobrar_condominio boolean not null default false,
  cobrar_iptu boolean not null default false,
  valor_seguro_incendio numeric(12,2) not null default 0,
  garantia text not null default 'fiador' check (garantia in ('fiador','caucao','seguro_fianca','titulo_capitalizacao','sem_garantia')),
  valor_garantia numeric(14,2),
  detalhes_garantia text,
  data_encerramento date,
  motivo_encerramento text,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists contratos_status_idx on public.contratos(status);
create index if not exists contratos_imovel_idx on public.contratos(imovel_id);
create index if not exists contratos_inquilino_idx on public.contratos(inquilino_id);

create table if not exists public.contrato_fiadores (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  pessoa_id uuid not null references public.pessoas(id) on delete restrict,
  unique (contrato_id, pessoa_id)
);

-- ---------------------------------------------------------------------
-- Plano de contas e contas bancárias
-- ---------------------------------------------------------------------
create table if not exists public.categorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null unique,
  tipo text not null check (tipo in ('receita','despesa')),
  grupo text,
  -- Valores de terceiros (aluguel recebido / repassado): passam pelo caixa
  -- mas não são receita nem despesa da imobiliária (ficam fora do DRE).
  transitoria boolean not null default false,
  sistema boolean not null default false,
  created_at timestamptz not null default now()
);
insert into public.categorias (nome, tipo, grupo, transitoria, sistema) values
  ('Aluguéis recebidos (terceiros)', 'receita', 'Locação', true, true),
  ('Repasses a proprietários', 'despesa', 'Locação', true, true),
  ('Transferência entre contas', 'despesa', 'Transferências', true, true),
  ('Taxa de administração', 'receita', 'Receitas operacionais', false, true),
  ('Taxa de intermediação', 'receita', 'Receitas operacionais', false, false),
  ('Comissão de venda', 'receita', 'Receitas operacionais', false, false),
  ('Vistorias e serviços', 'receita', 'Receitas operacionais', false, false),
  ('Outras receitas', 'receita', 'Outras', false, false),
  ('Salários e encargos', 'despesa', 'Pessoal', false, false),
  ('Comissões de corretores', 'despesa', 'Pessoal', false, false),
  ('Aluguel e condomínio do escritório', 'despesa', 'Administrativas', false, false),
  ('Energia, água e internet', 'despesa', 'Administrativas', false, false),
  ('Sistemas e softwares', 'despesa', 'Administrativas', false, false),
  ('Marketing e portais', 'despesa', 'Comerciais', false, false),
  ('Tarifas bancárias', 'despesa', 'Financeiras', false, false),
  ('Impostos e taxas', 'despesa', 'Tributárias', false, false),
  ('Manutenção de imóveis', 'despesa', 'Operacionais', false, false),
  ('Outras despesas', 'despesa', 'Outras', false, false)
on conflict (nome) do nothing;

create table if not exists public.contas_bancarias (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  tipo text not null default 'corrente' check (tipo in ('corrente','poupanca','caixa','investimento')),
  banco text,
  agencia text,
  conta text,
  saldo_inicial numeric(14,2) not null default 0,
  data_saldo_inicial date not null default current_date,
  ativa boolean not null default true,
  created_at timestamptz not null default now()
);
insert into public.contas_bancarias (nome, tipo)
select 'Caixa', 'caixa' where not exists (select 1 from public.contas_bancarias);

-- ---------------------------------------------------------------------
-- Lançamentos avulsos de um contrato, cobrados do inquilino (na próxima
-- cobrança) ou acertados com o proprietário (no próximo repasse).
-- ---------------------------------------------------------------------
create table if not exists public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  competencia date not null,
  descricao text not null,
  valor numeric(14,2) not null check (valor > 0),
  destino text not null check (destino in ('inquilino','proprietario')),
  natureza text not null default 'debito' check (natureza in ('debito','credito')),
  -- Para débitos do inquilino: o valor recebido vai para o proprietário?
  repassar boolean not null default true,
  parcela text,
  cobranca_id uuid,
  repasse_id uuid,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists lancamentos_contrato_idx on public.lancamentos(contrato_id);

-- ---------------------------------------------------------------------
-- Cobranças (faturas mensais do inquilino) e seus itens
-- ---------------------------------------------------------------------
create table if not exists public.cobrancas (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  contrato_id uuid not null references public.contratos(id) on delete restrict,
  competencia date not null,
  vencimento date not null,
  valor numeric(14,2) not null default 0,
  status text not null default 'aberta' check (status in ('aberta','paga','cancelada')),
  data_pagamento date,
  valor_pago numeric(14,2),
  multa numeric(12,2) not null default 0,
  juros numeric(12,2) not null default 0,
  desconto numeric(12,2) not null default 0,
  forma_pagamento text,
  conta_id uuid references public.contas_bancarias(id) on delete set null,
  repasse_gerado boolean not null default false,
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (contrato_id, competencia)
);
create index if not exists cobrancas_status_idx on public.cobrancas(status, vencimento);

create table if not exists public.cobranca_itens (
  id uuid primary key default gen_random_uuid(),
  cobranca_id uuid not null references public.cobrancas(id) on delete cascade,
  tipo text not null default 'outros' check (tipo in ('aluguel','condominio','iptu','seguro','taxa','desconto','outros')),
  descricao text not null,
  valor numeric(14,2) not null,
  repassar boolean not null default true,
  lancamento_id uuid references public.lancamentos(id) on delete set null
);
create index if not exists cobranca_itens_cobranca_idx on public.cobranca_itens(cobranca_id);

do $$ begin
  alter table public.lancamentos add constraint lancamentos_cobranca_fk
    foreign key (cobranca_id) references public.cobrancas(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Repasses aos proprietários
-- ---------------------------------------------------------------------
create table if not exists public.repasses (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  proprietario_id uuid not null references public.pessoas(id) on delete restrict,
  contrato_id uuid references public.contratos(id) on delete restrict,
  cobranca_id uuid references public.cobrancas(id) on delete restrict,
  competencia date not null,
  percentual numeric(6,3) not null default 100,
  valor_bruto numeric(14,2) not null default 0,
  taxa_administracao numeric(14,2) not null default 0,
  taxa_intermediacao numeric(14,2) not null default 0,
  deducoes numeric(14,2) not null default 0,
  creditos numeric(14,2) not null default 0,
  valor_liquido numeric(14,2) not null default 0,
  status text not null default 'pendente' check (status in ('pendente','pago','cancelado')),
  data_prevista date,
  data_pagamento date,
  conta_id uuid references public.contas_bancarias(id) on delete set null,
  detalhes jsonb not null default '[]',
  observacoes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists repasses_status_idx on public.repasses(status);
create index if not exists repasses_proprietario_idx on public.repasses(proprietario_id);

do $$ begin
  alter table public.lancamentos add constraint lancamentos_repasse_fk
    foreign key (repasse_id) references public.repasses(id) on delete set null;
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- Financeiro: contas a pagar e a receber / movimentação de caixa
-- ---------------------------------------------------------------------
create table if not exists public.movimentos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('receita','despesa')),
  descricao text not null,
  valor numeric(14,2) not null check (valor >= 0),
  vencimento date not null,
  data_pagamento date,
  valor_pago numeric(14,2),
  status text not null default 'aberto' check (status in ('aberto','pago','cancelado')),
  categoria_id uuid references public.categorias(id) on delete set null,
  conta_id uuid references public.contas_bancarias(id) on delete set null,
  pessoa_id uuid references public.pessoas(id) on delete set null,
  contrato_id uuid references public.contratos(id) on delete set null,
  cobranca_id uuid references public.cobrancas(id) on delete set null,
  repasse_id uuid references public.repasses(id) on delete set null,
  documento text,
  observacoes text,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists movimentos_venc_idx on public.movimentos(status, vencimento);
create index if not exists movimentos_pag_idx on public.movimentos(data_pagamento);

-- ---------------------------------------------------------------------
-- Índices de reajuste (variação mensal em %) e histórico de reajustes
-- ---------------------------------------------------------------------
create table if not exists public.indices (
  id uuid primary key default gen_random_uuid(),
  indice text not null check (indice in ('IGPM','IPCA','INPC','IVAR')),
  competencia date not null,
  percentual numeric(8,4) not null,
  unique (indice, competencia)
);

create table if not exists public.reajustes (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete cascade,
  data_reajuste date not null,
  indice text not null,
  percentual numeric(8,4) not null,
  valor_anterior numeric(14,2) not null,
  valor_novo numeric(14,2) not null,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Manutenções / ordens de serviço
-- ---------------------------------------------------------------------
create table if not exists public.chamados (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  imovel_id uuid not null references public.imoveis(id) on delete cascade,
  contrato_id uuid references public.contratos(id) on delete set null,
  titulo text not null,
  descricao text,
  prioridade text not null default 'media' check (prioridade in ('baixa','media','alta','urgente')),
  status text not null default 'aberto' check (status in ('aberto','em_andamento','concluido','cancelado')),
  fornecedor_id uuid references public.pessoas(id) on delete set null,
  custo numeric(14,2),
  responsavel_custo text not null default 'proprietario' check (responsavel_custo in ('proprietario','inquilino','imobiliaria')),
  lancado boolean not null default false,
  data_abertura date not null default current_date,
  data_conclusao date,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Gatilhos de updated_at
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pessoas','imoveis','contratos','cobrancas','repasses','movimentos','chamados','configuracoes'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Segurança (RLS)
-- Cadastros: qualquer usuário ativo lê e altera.
-- Financeiro: usuários ativos consultam; só admin/gerente/financeiro alteram.
-- Equipe e configurações: só admin/gerente alteram.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['pessoas','imoveis','imovel_proprietarios','contratos','contrato_fiadores','lancamentos','chamados'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "membros" on public.%I', t);
    execute format('create policy "membros" on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
  end loop;

  foreach t in array array['cobrancas','cobranca_itens','repasses','movimentos','contas_bancarias','categorias','indices','reajustes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "membros_ler" on public.%I', t);
    execute format('create policy "membros_ler" on public.%I for select to authenticated using (public.is_member())', t);
    execute format('drop policy if exists "financeiro_alterar" on public.%I', t);
    execute format('create policy "financeiro_alterar" on public.%I for all to authenticated using (public.is_financeiro()) with check (public.is_financeiro())', t);
  end loop;
end $$;

alter table public.profiles enable row level security;
drop policy if exists "profiles_ler" on public.profiles;
create policy "profiles_ler" on public.profiles for select to authenticated using (public.is_member() or id = auth.uid());
drop policy if exists "profiles_editar" on public.profiles;
create policy "profiles_editar" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin());

-- Usuário comum edita o próprio perfil, mas não o próprio cargo nem o status.
create or replace function public.proteger_cargo()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin()
     and (new.cargo is distinct from old.cargo or new.ativo is distinct from old.ativo) then
    raise exception 'Apenas administradores podem alterar cargo ou status.';
  end if;
  return new;
end $$;
drop trigger if exists profiles_proteger_cargo on public.profiles;
create trigger profiles_proteger_cargo before update on public.profiles
  for each row execute function public.proteger_cargo();

alter table public.configuracoes enable row level security;
drop policy if exists "config_ler" on public.configuracoes;
create policy "config_ler" on public.configuracoes for select to authenticated using (public.is_member());
drop policy if exists "config_admin" on public.configuracoes;
create policy "config_admin" on public.configuracoes for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Saldo das contas (saldo inicial + movimentos pagos)
-- ---------------------------------------------------------------------
create or replace view public.saldos_contas with (security_invoker = true) as
select c.id, c.nome, c.tipo, c.banco, c.agencia, c.conta, c.ativa, c.saldo_inicial,
  c.saldo_inicial
  + coalesce(sum(case when m.tipo = 'receita' then coalesce(m.valor_pago, m.valor) end), 0)
  - coalesce(sum(case when m.tipo = 'despesa' then coalesce(m.valor_pago, m.valor) end), 0) as saldo
from public.contas_bancarias c
left join public.movimentos m on m.conta_id = c.id and m.status = 'pago' and m.data_pagamento >= c.data_saldo_inicial
group by c.id;

-- ---------------------------------------------------------------------
-- Permissões das funções e tabelas
-- Projetos novos do Supabase não liberam as tabelas para a API
-- automaticamente: usuários logados recebem acesso (o RLS decide o que
-- cada um vê e altera). Visitantes sem login (anon) não recebem nada.
-- ---------------------------------------------------------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.proteger_cargo() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_member() from public, anon;
revoke execute on function public.is_financeiro() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_financeiro() to authenticated;

grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Usuários criados antes deste script (o gatilho ainda não existia):
-- ganham perfil agora. Se ninguém for administrador, o mais antigo vira
-- administrador ativo; os demais ficam aguardando aprovação na Equipe.
-- ---------------------------------------------------------------------
insert into public.profiles (id, nome, email, cargo, ativo)
select u.id,
  coalesce(nullif(trim(u.raw_user_meta_data->>'nome'), ''), split_part(u.email, '@', 1)),
  u.email, 'operacional', false
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
on conflict (id) do nothing;

update public.profiles set cargo = 'admin', ativo = true
where id = (select p.id from public.profiles p join auth.users u on u.id = p.id order by u.created_at limit 1)
  and not exists (select 1 from public.profiles where cargo = 'admin' and ativo);
