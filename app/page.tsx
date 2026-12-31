import type { Metadata } from "next";
import ToolWorkspace from "../components/organisms/ToolWorkspace";

export const metadata: Metadata = {
  title: "Private image tools",
  description: "Compress, resize, crop, and edit images in your browser. Your files stay on your device."
};

export default function HomePage() {
  return <ToolWorkspace tool="compress" />;
}
