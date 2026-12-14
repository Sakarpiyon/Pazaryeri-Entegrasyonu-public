import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pazaryeri Entegrasyonu",
  description: "Pazaryeri sipariş Excel dosyaları için yerel operasyon paneli."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const themeScript = `
    (function() {
      try {
        var theme = window.localStorage.getItem("theme") || "light";
        if (theme !== "dark" && theme !== "light") theme = "light";
        document.documentElement.dataset.theme = theme;
      } catch (_) {
        document.documentElement.dataset.theme = "light";
      }
    })();
  `;

  return (
    <html lang="tr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
