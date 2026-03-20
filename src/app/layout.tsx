import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WealthLab — Investment Strategy Backtester",
  description: "Simulate how wealth would have grown with varying contributions, delayed deployments, and multiple investment strategies.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
