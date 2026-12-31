import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Pixelcraft — image tools, kept local",
  description:
    "A thoughtful collection of image tools that process your files in your browser. Your images stay on your device."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
