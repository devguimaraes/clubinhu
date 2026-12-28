import type { Metadata, Viewport } from "next";
import { Gabarito, Geist_Mono, Schibsted_Grotesk } from "next/font/google";
import { headers } from "next/headers";
import { BRAND_DESCRIPTION, BRAND_NAME } from "@/components/brand";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const schibsted = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

const gabarito = Gabarito({
  variable: "--font-gabarito",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: BRAND_NAME,
    // "Entrar no Grupinho", "Regras no Grupinho": le bem com todas as telas.
    template: "%s no Grupinho",
  },
  description: BRAND_DESCRIPTION,
};

/** A barra do celular acompanha o fundo do tema (`--background`). */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#15121f" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const requestHeaders = await headers();
  const nonce = requestHeaders.get("x-nonce") ?? undefined;

  return (
    <html
      lang="pt-BR"
      suppressHydrationWarning
      className={`${schibsted.variable} ${gabarito.variable} ${geistMono.variable}`}
    >
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
          nonce={nonce}
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
