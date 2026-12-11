"use server";

import { exigirFinanceiro } from "@/lib/auth";
import { parseNumero, texto } from "@/lib/format";
import { checar, executar, type Estado } from "@/lib/estado";

const INDICES = ["IGPM", "IPCA", "INPC", "IVAR"];

export async function salvarIndice(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const indice = String(f.get("indice"));
    const mes = texto(f.get("competencia"));
    const pct = parseNumero(f.get("percentual"));
    if (!INDICES.includes(indice) || !mes || pct == null) throw new Error("Informe índice, mês e variação.");
    checar(await supabase.from("indices").upsert({ indice, competencia: `${mes}-01`, percentual: pct }, { onConflict: "indice,competencia" }));
    return `${indice} de ${mes.slice(5)}/${mes.slice(0, 4)} salvo.`;
  }, ["/reajustes"]);
}

/** Cola vários meses de uma vez: uma linha por mês, "MM/AAAA;0,52". */
export async function importarIndices(_: Estado, f: FormData): Promise<Estado> {
  return executar(async () => {
    const { supabase } = await exigirFinanceiro();
    const indice = String(f.get("indice"));
    if (!INDICES.includes(indice)) throw new Error("Escolha o índice.");
    const linhas = String(f.get("texto") ?? "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const registros = linhas.map((l) => {
      const m = l.match(/^(\d{1,2})[/-](\d{4})\s*[;\t ]\s*(-?[\d.,]+)\s*%?$/);
      if (!m) throw new Error(`Linha inválida: "${l}". Use MM/AAAA;variação (ex.: 03/2026;0,52).`);
      return { indice, competencia: `${m[2]}-${m[1].padStart(2, "0")}-01`, percentual: parseNumero(m[3]) };
    });
    if (!registros.length) throw new Error("Cole ao menos uma linha.");
    checar(await supabase.from("indices").upsert(registros, { onConflict: "indice,competencia" }));
    return `${registros.length} mês(es) de ${indice} salvos.`;
  }, ["/reajustes"]);
}
