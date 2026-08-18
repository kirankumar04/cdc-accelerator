import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CDC Velocity Engine | Next-Gen Change Data Capture",
  description: "Connect source PostgreSQL databases and stream change data capture (CDC) in real-time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased min-h-screen bg-[#08090d] text-slate-100 selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
