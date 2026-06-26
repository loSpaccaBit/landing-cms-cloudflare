export default {
  type: "hero",
  name: "Hero",
  schema: {
    title: { type: "string", required: true },
    subtitle: { type: "string" },
    image_url: { type: "string" },
    image_alt: { type: "string" },
    cta_text: { type: "string" },
    cta_url: { type: "string" },
    alignment: { type: "string" },
    background_color: { type: "string" },
    text_color: { type: "string" }
  }
};
