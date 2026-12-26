import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NOIR ATELIER — Премиальный барбершоп в Ташкенте",
  description:
    "Ателье мужской стрижки, архитектуры бороды и королевского бритья в центре Ташкента. Онлайн-запись, Telegram Mini App и ИИ-ассистент.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600&family=JetBrains+Mono:wght@400;500&family=Manrope:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#09090B] text-[#F4F1EA] antialiased">
        {children}
      </body>
    </html>
  );
}
