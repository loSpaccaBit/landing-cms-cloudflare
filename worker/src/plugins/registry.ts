import hero from "./hero/schema";
import features from "./features/schema";
import gallery from "./gallery/schema";
import text from "./text/schema";
import cta from "./cta/schema";
import footer from "./footer/schema";

export interface PluginFieldSchema {
  type: "string" | "number" | "boolean" | "array" | "object";
  required?: boolean;
  of?: Record<string, PluginFieldSchema>;
}

export interface PluginSchema {
  type: string;
  name: string;
  schema: Record<string, PluginFieldSchema>;
}

export const registry: PluginSchema[] = [
  hero,
  features,
  gallery,
  text,
  cta,
  footer
];

export default registry;
