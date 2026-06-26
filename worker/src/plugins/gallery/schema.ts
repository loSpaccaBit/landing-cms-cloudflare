export default {
  type: "gallery",
  name: "Gallery",
  schema: {
    title: { type: "string" },
    columns: { type: "number" },
    images: {
      type: "array",
      of: {
        url: { type: "string", required: true },
        alt: { type: "string" },
        caption: { type: "string" },
        link_url: { type: "string" }
      }
    }
  }
};
