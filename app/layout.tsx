import type { Metadata } from "next";
import { ImageWorkspaceProvider } from "../features/image-tools/workspace-context";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Pixelcraft — image tools, kept local",
    template: "%s | Pixelcraft"
  },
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
      <body>
        <ImageWorkspaceProvider>{children}</ImageWorkspaceProvider>
      </body>
    </html>
  );
}
