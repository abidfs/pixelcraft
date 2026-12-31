import type { Metadata } from "next";
import ToolWorkspace from "../../../components/organisms/ToolWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("compress");
}

export default function CompressPage() {
  return <ToolWorkspace tool="compress" />;
}
