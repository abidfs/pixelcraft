import type { Metadata } from "next";
import ToolWorkspace from "../../../components/organisms/ToolWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("convert");
}

export default function ConvertPage() {
  return <ToolWorkspace tool="convert" />;
}
