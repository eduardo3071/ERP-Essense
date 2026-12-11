import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { API_URL } from "@/lib/api";

// Baixa a planilha da DIMOB gerada pela API, com o login do usuário.
export async function GET(request: NextRequest) {
  const ano = request.nextUrl.searchParams.get("ano") ?? "";
  if (!/^\d{4}$/.test(ano)) return NextResponse.json({ erro: "Ano inválido." }, { status: 400 });
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!user || !session) return NextResponse.redirect(new URL("/login", request.url));

  try {
    const r = await fetch(`${API_URL}/relatorios/dimob?ano=${ano}&formato=csv`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
    if (!r.ok) return NextResponse.json({ erro: `A API respondeu ${r.status}.` }, { status: r.status });
    return new NextResponse(await r.arrayBuffer(), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="dimob-${ano}.csv"` },
    });
  } catch {
    return NextResponse.json({ erro: "A API do ERP não respondeu." }, { status: 502 });
  }
}
