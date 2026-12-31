import type { Metadata } from "next";
import { getToolDefinition, type ToolId } from "./tools";

export function getToolMetadata(id: ToolId): Metadata {
  const tool = getToolDefinition(id);
  if (!tool?.available) throw new Error(`Cannot create a public route for unavailable tool "${id}".`);

  const description = tool.id === "html-to-image"
    ? `${tool.description} Webpage URLs are loaded directly by your browser and are never fetched by our server.`
    : `${tool.description} Process privately in your browser; your files stay on your device.`;
  return {
    title: tool.name,
    description,
    openGraph: {
      title: `${tool.name} | Pixelcraft`,
      description,
      type: "website"
    }
  };
}
