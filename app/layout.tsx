import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import NavTabs from "./components/NavTabs";
import ScrollHeader from "./components/ScrollHeader";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "India Tweet Researcher",
  description: "Daily neutral commentary tweets on India's trending topics, with research and image ideas.",
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f2f2f7" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`}>
      <body className="min-h-full">
        <ScrollHeader>
          <div className="mx-auto flex h-14 max-w-2xl items-center gap-3 px-4">
            <span className="min-w-0 truncate text-[15px] font-semibold">India Tweet Researcher</span>
            <span className="flex-1" />
            <NavTabs />
          </div>
        </ScrollHeader>
        <main className="mx-auto max-w-2xl px-4 pb-40 pt-4">{children}</main>
      </body>
    </html>
  );
}
