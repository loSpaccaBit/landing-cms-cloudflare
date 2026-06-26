export default {
  type: "text",
  name: "Text",
  schema: {
    title: { type: "string" },
    body: { type: "string", required: true },
    alignment: { type: "string" },
    background_color: { type: "string" },
    text_color: { type: "string" },
    max_width: { type: "number" }
  }
};
