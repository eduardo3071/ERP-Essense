import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const pgf = localFont({
  variable: "--font-pgf",
  display: "swap",
  src: [
    { path: "../fonts/PGFNow-Light.ttf", weight: "300", style: "normal" },
    { path: "../fonts/PGFNow-Book.ttf", weight: "400", style: "normal" },
    { path: "../fonts/PGFNow-BookItalic.ttf", weight: "400", style: "italic" },
    { path: "../fonts/PGFNow-Medium.ttf", weight: "500", style: "normal" },
    { path: "../fonts/PGFNow-Bold.ttf", weight: "700", style: "normal" },
    { path: "../fonts/PGFNow-ExtraBold.ttf", weight: "800", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: { default: "ERP Essense Imóveis", template: "%s · ERP Essense" },
  description: "ERP de administração de imóveis e locação da Essense Negócios Imobiliários.",
  icons: { icon: "/brand/isotipo-dourado.png" },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${pgf.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
