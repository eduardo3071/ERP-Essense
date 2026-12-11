import type { NextConfig } from "next";

// O CRM é 100% autenticado e dinâmico: cada página lê a sessão do usuário,
// então usamos a renderização dinâmica padrão (sem Cache Components).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  experimental: {
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
