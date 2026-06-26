import { defineAsyncComponent, type Component } from "vue";

const registry: Record<string, Component> = {
  hero: defineAsyncComponent(() => import("./hero/Editor.vue")),
  features: defineAsyncComponent(() => import("./features/Editor.vue")),
  gallery: defineAsyncComponent(() => import("./gallery/Editor.vue")),
  text: defineAsyncComponent(() => import("./text/Editor.vue")),
  cta: defineAsyncComponent(() => import("./cta/Editor.vue")),
  footer: defineAsyncComponent(() => import("./footer/Editor.vue")),
};

export function getPluginEditor(type: string): Component | undefined {
  return registry[type];
}
