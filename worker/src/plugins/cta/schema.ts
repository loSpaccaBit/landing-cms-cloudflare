export default {
  type: "cta",
  name: "Call To Action",
  schema: {
    title: { type: "string", required: true },
    subtitle: { type: "string" },
    button_text: { type: "string", required: true },
    button_url: { type: "string", required: true },
    background_color: { type: "string" },
    text_color: { type: "string" },
    alignment: { type: "string" }
  }
};
