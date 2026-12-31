import type { Metadata } from "next";
import ToolWorkspace from "../../../components/organisms/ToolWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("watermark");
}

export default function WatermarkPage() {
  return <ToolWorkspace tool="watermark" />;
}
