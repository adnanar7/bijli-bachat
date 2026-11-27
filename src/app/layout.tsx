import type { Metadata, Viewport } from "next";
import { Archivo_Black, Inter, Noto_Nastaliq_Urdu, Noto_Naskh_Arabic } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Hydrator } from "@/components/Hydrator";
import { BottomNav } from "@/components/BottomNav";
import { Sidebar } from "@/components/Sidebar";
import { Toaster } from "@/components/Toaster";
import { LANG_STORAGE_KEY } from "@/i18n/translate";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
// Chunky display face for English headlines (poster style).
const archivo = Archivo_Black({ subsets: ["latin"], weight: "400", variable: "--font-archivo", display: "swap" });
const nastaliq = Noto_Nastaliq_Urdu({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-nastaliq",
  display: "swap",
});
// Loaded but not preloaded: fallback Urdu font, switchable in globals.css (--font-urdu).
const naskh = Noto_Naskh_Arabic({
  subsets: ["arabic"],
  weight: ["400", "700"],
  variable: "--font-naskh",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "BijliBachat AI — بجلی بچت",
  description: "Stop crossing 200 units before the bill arrives. Urdu-first electricity bill helper.",
  applicationName: "BijliBachat",
  manifest: "/manifest.json",
  icons: { apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "BijliBachat", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1e45fb",
  viewportFit: "cover",
};

// Runs before paint so a returning English user doesn't see an RTL flash.
const langScript = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  LANG_STORAGE_KEY,
)})||"null");var l=s&&s.state&&s.state.lang==="en"?"en":"ur";document.documentElement.lang=l;document.documentElement.dir=l==="ur"?"rtl":"ltr";}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="ur"
      dir="rtl"
      suppressHydrationWarning
      className={`${inter.variable} ${archivo.variable} ${nastaliq.variable} ${naskh.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: langScript }} />
      </head>
      {/* Browser extensions (e.g. ColorZilla) add attributes to <body> before React loads. */}
      <body className="antialiased" suppressHydrationWarning>
        <Hydrator />
        <div className="lg:flex">
          <Sidebar />
          <div className="min-w-0 flex-1">
            <Header />
            <div className="mx-auto w-full max-w-md px-4 pb-28 sm:max-w-2xl lg:max-w-6xl lg:px-10 lg:pb-12">{children}</div>
          </div>
        </div>
        <BottomNav />
        <Toaster />
      </body>
    </html>
  );
}
