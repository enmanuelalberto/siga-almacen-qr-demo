import type { Metadata, Viewport } from "next";
import "./globals.css";
import { DemoProvider } from "@/components/DemoProvider";
import DemoShell from "@/components/DemoShell";

export const metadata: Metadata = {
  title: "SIGA-QR Demo — Sistema de Gestión de Almacén",
  description:
    "Demo interactiva responsiva para gestión de almacén por Estante, Bandeja y Puesto con QR, código de barras y control FEFO.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen antialiased">
        <DemoProvider>
          <DemoShell>{children}</DemoShell>
        </DemoProvider>
      </body>
    </html>
  );
}
