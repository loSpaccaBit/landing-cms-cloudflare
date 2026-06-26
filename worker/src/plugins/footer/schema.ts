export default {
  type: "footer",
  name: "Footer",
  schema: {
    copyright_text: { type: "string" },
    logo_url: { type: "string" },
    links: {
      type: "array",
      of: {
        label: { type: "string", required: true },
        url: { type: "string", required: true }
      }
    },
    social_links: {
      type: "array",
      of: {
        platform: { type: "string", required: true },
        url: { type: "string", required: true }
      }
    },
    background_color: { type: "string" },
    text_color: { type: "string" }
  }
};
