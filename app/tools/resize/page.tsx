import type { Metadata } from "next";
import ToolWorkspace from "../../../components/organisms/ToolWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("resize");
}

export default function ResizePage() {
  return <ToolWorkspace tool="resize" />;
}
