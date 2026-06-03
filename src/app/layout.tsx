import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { DisplayModeProvider } from "@/contexts/display-mode-context";
import { Sidebar } from "@/components/layout/sidebar";
import { Toaster } from "@/components/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "1% Trading Tool",
  description: "Professional trading journal and data collector for serious traders",
  icons: {
    icon: "/logo.webp",
    apple: "/logo.webp",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Suppress dev-overlay errors thrown by browser extensions (e.g. MetaMask's inpage.js) — not part of this app */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                function fromExtension(text) {
                  return typeof text === "string" && (text.indexOf("chrome-extension://") !== -1 || text.indexOf("moz-extension://") !== -1);
                }
                window.addEventListener("error", function (e) {
                  var stack = e && e.error && e.error.stack;
                  if (fromExtension(e.filename) || fromExtension(stack)) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                  }
                }, true);
                window.addEventListener("unhandledrejection", function (e) {
                  var reason = e && e.reason;
                  var stack = reason && (reason.stack || String(reason));
                  if (fromExtension(stack)) {
                    e.stopImmediatePropagation();
                    e.preventDefault();
                  }
                }, true);
              })();
            `,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Color+Emoji&display=swap" rel="stylesheet" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <DisplayModeProvider>
            <div className="flex min-h-screen">
              <Sidebar />
              <main className="flex-1 ml-64">
                <div className="p-6">
                  {children}
                </div>
              </main>
            </div>
            <Toaster />
          </DisplayModeProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
