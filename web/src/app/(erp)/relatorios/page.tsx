import Link from "next/link";
import { AlertTriangle, BarChart3, FileSpreadsheet, LineChart, UserRound } from "lucide-react";
import { Cabecalho } from "@/components/ui";

export const metadata = { title: "Relatórios" };

const RELATORIOS = [
  { href: "/relatorios/dre", titulo: "DRE da imobiliária", texto: "Receitas (taxas de administração e intermediação, serviços) menos despesas do período.", icone: BarChart3 },
  { href: "/relatorios/fluxo-caixa", titulo: "Fluxo de caixa", texto: "Entradas e saídas realizadas e previstas, mês a mês.", icone: LineChart },
  { href: "/relatorios/inadimplencia", titulo: "Inadimplência", texto: "Cobranças vencidas com valor atualizado (multa e juros) e faixas de atraso.", icone: AlertTriangle },
  { href: "/relatorios/extrato-proprietario", titulo: "Extrato do proprietário", texto: "Repasses de um proprietário no período, com taxas e deduções. Pronto para imprimir.", icone: UserRound },
  { href: "/relatorios/dimob", titulo: "DIMOB (base anual)", texto: "Aluguéis pagos e comissões por contrato e proprietário, mês a mês, para a declaração.", icone: FileSpreadsheet },
];

export default function RelatoriosPage() {
  return (
    <>
      <Cabecalho titulo="Relatórios" subtitulo="Calculados pela API do ERP a partir dos lançamentos" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {RELATORIOS.map(({ href, titulo, texto, icone: Icone }) => (
          <Link key={href} href={href} className="card group p-5 transition-shadow hover:shadow-md">
            <Icone size={22} className="text-cobre" />
            <p className="mt-3 font-medium text-verde-900 group-hover:underline">{titulo}</p>
            <p className="mt-1 text-sm text-grafite/60">{texto}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
