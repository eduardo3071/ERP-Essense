export type Cargo = "admin" | "gerente" | "financeiro" | "operacional";

export type Profile = {
  id: string;
  nome: string;
  email: string | null;
  telefone: string | null;
  cargo: Cargo;
  ativo: boolean;
  created_at: string;
};

export type Papel = "proprietario" | "inquilino" | "fiador" | "fornecedor";

export type Pessoa = {
  id: string;
  tipo_pessoa: "PF" | "PJ";
  nome: string;
  cpf_cnpj: string | null;
  rg_ie: string | null;
  email: string | null;
  telefone: string | null;
  celular: string | null;
  data_nascimento: string | null;
  profissao: string | null;
  estado_civil: string | null;
  nacionalidade: string | null;
  papeis: Papel[];
  cep: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  tipo_conta: string | null;
  chave_pix: string | null;
  favorecido: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: string;
};

export type Imovel = {
  id: string;
  codigo: string;
  tipo: string;
  finalidade: "residencial" | "comercial" | "misto" | "rural";
  status: "disponivel" | "locado" | "vendido" | "inativo";
  cep: string | null;
  endereco: string;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  condominio_nome: string | null;
  matricula: string | null;
  inscricao_iptu: string | null;
  area_m2: number | null;
  quartos: number | null;
  vagas: number | null;
  valor_aluguel: number | null;
  valor_venda: number | null;
  valor_condominio: number | null;
  valor_iptu_mensal: number | null;
  taxa_administracao: number | null;
  observacoes: string | null;
  created_at: string;
};

export type ImovelProprietario = { id: string; imovel_id: string; pessoa_id: string; percentual: number };

export type Contrato = {
  id: string;
  codigo: string;
  imovel_id: string;
  inquilino_id: string;
  status: "em_elaboracao" | "ativo" | "encerrado" | "rescindido";
  finalidade: "residencial" | "comercial" | "temporada";
  data_inicio: string;
  data_fim: string | null;
  prazo_meses: number | null;
  valor_aluguel: number;
  dia_vencimento: number;
  dia_repasse: number | null;
  repasse_garantido: boolean;
  indice_reajuste: "IGPM" | "IPCA" | "INPC" | "IVAR" | "FIXO" | "NENHUM";
  ultimo_reajuste: string | null;
  taxa_administracao: number;
  taxa_intermediacao: number;
  multa_atraso: number;
  juros_mes: number;
  desconto_pontualidade: number;
  cobrar_condominio: boolean;
  cobrar_iptu: boolean;
  valor_seguro_incendio: number;
  garantia: "fiador" | "caucao" | "seguro_fianca" | "titulo_capitalizacao" | "sem_garantia";
  valor_garantia: number | null;
  detalhes_garantia: string | null;
  data_encerramento: string | null;
  motivo_encerramento: string | null;
  observacoes: string | null;
  created_at: string;
};

export type Lancamento = {
  id: string;
  contrato_id: string;
  competencia: string;
  descricao: string;
  valor: number;
  destino: "inquilino" | "proprietario";
  natureza: "debito" | "credito";
  repassar: boolean;
  parcela: string | null;
  cobranca_id: string | null;
  repasse_id: string | null;
  created_at: string;
};

export type Cobranca = {
  id: string;
  numero: number;
  contrato_id: string;
  competencia: string;
  vencimento: string;
  valor: number;
  status: "aberta" | "paga" | "cancelada";
  data_pagamento: string | null;
  valor_pago: number | null;
  multa: number;
  juros: number;
  desconto: number;
  forma_pagamento: string | null;
  conta_id: string | null;
  repasse_gerado: boolean;
  observacoes: string | null;
  created_at: string;
};

export type CobrancaItem = {
  id: string;
  cobranca_id: string;
  tipo: "aluguel" | "condominio" | "iptu" | "seguro" | "taxa" | "desconto" | "outros";
  descricao: string;
  valor: number;
  repassar: boolean;
};

export type Repasse = {
  id: string;
  numero: number;
  proprietario_id: string;
  contrato_id: string | null;
  cobranca_id: string | null;
  competencia: string;
  percentual: number;
  valor_bruto: number;
  taxa_administracao: number;
  taxa_intermediacao: number;
  deducoes: number;
  creditos: number;
  valor_liquido: number;
  status: "pendente" | "pago" | "cancelado";
  data_prevista: string | null;
  data_pagamento: string | null;
  conta_id: string | null;
  detalhes: { descricao: string; valor: string }[];
  observacoes: string | null;
  created_at: string;
};

export type Categoria = { id: string; nome: string; tipo: "receita" | "despesa"; grupo: string | null; transitoria: boolean; sistema: boolean };

export type ContaBancaria = {
  id: string;
  nome: string;
  tipo: "corrente" | "poupanca" | "caixa" | "investimento";
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  saldo_inicial: number;
  data_saldo_inicial: string;
  ativa: boolean;
};

export type Movimento = {
  id: string;
  tipo: "receita" | "despesa";
  descricao: string;
  valor: number;
  vencimento: string;
  data_pagamento: string | null;
  valor_pago: number | null;
  status: "aberto" | "pago" | "cancelado";
  categoria_id: string | null;
  conta_id: string | null;
  pessoa_id: string | null;
  contrato_id: string | null;
  cobranca_id: string | null;
  repasse_id: string | null;
  documento: string | null;
  observacoes: string | null;
  created_at: string;
};

export type Chamado = {
  id: string;
  numero: number;
  imovel_id: string;
  contrato_id: string | null;
  titulo: string;
  descricao: string | null;
  prioridade: "baixa" | "media" | "alta" | "urgente";
  status: "aberto" | "em_andamento" | "concluido" | "cancelado";
  fornecedor_id: string | null;
  custo: number | null;
  responsavel_custo: "proprietario" | "inquilino" | "imobiliaria";
  lancado: boolean;
  data_abertura: string;
  data_conclusao: string | null;
  created_at: string;
};

export type Reajuste = {
  id: string;
  contrato_id: string;
  data_reajuste: string;
  indice: string;
  percentual: number;
  valor_anterior: number;
  valor_novo: number;
  created_at: string;
};
