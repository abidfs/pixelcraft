import type { Metadata } from "next";
import HtmlToImageWorkspace from "../../../components/organisms/HtmlToImageWorkspace";
import { getToolMetadata } from "../../../lib/tool-metadata";

export function generateMetadata(): Metadata {
  return getToolMetadata("html-to-image");
}

export default function HtmlToImagePage() {
  return <HtmlToImageWorkspace />;
}
