import type { Metadata } from "next";
import ToolWorkspace from "../../../components/organisms/ToolWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("edit");
}

export default function PhotoEditorPage() {
  return <ToolWorkspace tool="edit" />;
}
