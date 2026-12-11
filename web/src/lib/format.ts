const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR");
const pct = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 4 });
const TZ = "America/Sao_Paulo";

export const moeda = (v: number | string | null | undefined) => (v == null || v === "" ? "—" : brl.format(Number(v)));
export const numero = (v: number | null | undefined) => (v == null ? "—" : num.format(Number(v)));
export const percentual = (v: number | string | null | undefined) => (v == null || v === "" ? "—" : `${pct.format(Number(v))}%`);
export const moedaCompacta = (v: number | string | null | undefined) => {
  if (v == null) return "—";
  const n = Number(v);
  if (Math.abs(n) >= 1_000_000) return `R$ ${(n / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (Math.abs(n) >= 10_000) return `R$ ${(n / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return brl.format(n);
};

export const data = (v: string | null | undefined) => {
  if (!v) return "—";
  const d = v.length === 10 ? new Date(`${v}T12:00:00`) : new Date(v);
  return d.toLocaleDateString("pt-BR", { timeZone: TZ });
};
export const dataHora = (v: string | null | undefined) =>
  v
    ? new Date(v).toLocaleString("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
/** "2027-03-01" ou "2027-03" -> "03/2027" */
export const competencia = (v: string | null | undefined) => (v ? `${v.slice(5, 7)}/${v.slice(0, 4)}` : "—");
export const competenciaExtenso = (v: string) => `${MESES[Number(v.slice(5, 7)) - 1]} de ${v.slice(0, 4)}`;

/** Data de hoje em Brasília (AAAA-MM-DD). */
export function hoje() {
  return new Date().toLocaleDateString("en-CA", { timeZone: TZ });
}
/** Soma dias a uma data AAAA-MM-DD. */
export function somarDias(iso: string, n: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** Mês atual em Brasília (AAAA-MM). */
export function mesAtual() {
  return hoje().slice(0, 7);
}
/** Soma meses a um "AAAA-MM". */
export function somarMes(mes: string, n: number) {
  const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)) - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}
export function ultimoDiaMes(mes: string) {
  const d = new Date(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0);
  return `${mes}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Converte "1.234,56", "1234.56" ou "R$ 1.234" em número. */
export function parseNumero(v: FormDataEntryValue | null | undefined): number | null {
  if (v == null) return null;
  let s = String(v).trim().replace(/[R$%\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if ((s.match(/\./g) || []).length > 1 || /\.\d{3}$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

export const texto = (v: FormDataEntryValue | null | undefined) => {
  const s = v == null ? "" : String(v).trim();
  return s === "" ? null : s;
};

export const inteiro = (v: FormDataEntryValue | null | undefined) => {
  const n = parseNumero(v);
  return n == null ? null : Math.round(n);
};

/** Limpa texto de busca para uso seguro em filtros .or() do Supabase. */
export const limparBusca = (v: string) => v.replace(/[,()%*\\:"']/g, " ").trim().slice(0, 80);

export const soDigitos = (v: string | null | undefined) => (v ?? "").replace(/\D/g, "");

export function documento(v: string | null | undefined) {
  const d = soDigitos(v);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return v || "—";
}

export function linkWhatsapp(tel: string | null | undefined, msg?: string) {
  let d = soDigitos(tel);
  if (!d) return null;
  if (d.length <= 11) d = `55${d}`;
  return `https://wa.me/${d}${msg ? `?text=${encodeURIComponent(msg)}` : ""}`;
}

export function enderecoCurto(i: { endereco?: string | null; numero?: string | null; complemento?: string | null; bairro?: string | null } | null | undefined) {
  if (!i) return "—";
  return [[i.endereco, i.numero].filter(Boolean).join(", "), i.complemento, i.bairro].filter(Boolean).join(" · ") || "—";
}

export const ROTULOS = {
  cargo: { admin: "Administrador", gerente: "Gerente", financeiro: "Financeiro", operacional: "Operacional" },
  papel: { proprietario: "Proprietário", inquilino: "Inquilino", fiador: "Fiador", fornecedor: "Fornecedor" },
  finalidadeImovel: { residencial: "Residencial", comercial: "Comercial", misto: "Misto", rural: "Rural" },
  statusImovel: { disponivel: "Disponível", locado: "Locado", vendido: "Vendido", inativo: "Inativo" },
  statusContrato: { em_elaboracao: "Em elaboração", ativo: "Ativo", encerrado: "Encerrado", rescindido: "Rescindido" },
  finalidadeContrato: { residencial: "Residencial", comercial: "Comercial", temporada: "Temporada" },
  garantia: { fiador: "Fiador", caucao: "Caução", seguro_fianca: "Seguro fiança", titulo_capitalizacao: "Título de capitalização", sem_garantia: "Sem garantia" },
  indice: { IGPM: "IGP-M (FGV)", IPCA: "IPCA (IBGE)", INPC: "INPC (IBGE)", IVAR: "IVAR (FGV)", FIXO: "Percentual fixo", NENHUM: "Sem reajuste" },
  statusCobranca: { aberta: "Em aberto", paga: "Paga", cancelada: "Cancelada" },
  statusRepasse: { pendente: "Pendente", pago: "Pago", cancelado: "Cancelado" },
  statusMovimento: { aberto: "Em aberto", pago: "Pago", cancelado: "Cancelado" },
  tipoConta: { corrente: "Conta corrente", poupanca: "Poupança", caixa: "Caixa", investimento: "Investimento" },
  prioridade: { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" },
  statusChamado: { aberto: "Aberto", em_andamento: "Em andamento", concluido: "Concluído", cancelado: "Cancelado" },
  responsavelCusto: { proprietario: "Proprietário", inquilino: "Inquilino", imobiliaria: "Imobiliária" },
  formaPagamento: { boleto: "Boleto", pix: "Pix", transferencia: "Transferência", dinheiro: "Dinheiro", cartao: "Cartão", deposito: "Depósito" },
} as const;

export const TIPOS_IMOVEL = ["Apartamento", "Casa", "Casa em condomínio", "Cobertura", "Sobrado", "Kitnet", "Studio", "Flat", "Sala comercial", "Loja", "Galpão", "Prédio", "Terreno", "Chácara", "Sítio", "Ponto comercial", "Garagem"];
export const UFS = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"];
