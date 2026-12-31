import type { Metadata } from "next";
import ToolWorkspace from "../../../components/organisms/ToolWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("meme");
}

export default function MemeMakerPage() {
  return <ToolWorkspace tool="meme" />;
}
