
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Headaway | Study Abroad",
  description:
    "Personalized guidance for Tunisian students preparing their academic journey in Germany.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
