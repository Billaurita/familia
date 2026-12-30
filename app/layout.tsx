import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import { AuthProvider } from "@/controllers/AuthProvider";
import "./globals.css";

const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Familia: Arsip Keluarga",
  description: "Tempat menyimpan dan membagikan dokumen keluarga",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Ekstensi browser (mis. QuillBot) menambah atribut ke <html> sebelum React hydrate; abaikan hanya di elemen ini.
    <html lang="id" className={`${poppins.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
