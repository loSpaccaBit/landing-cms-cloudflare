export default {
  type: "features",
  name: "Features",
  schema: {
    title: { type: "string", required: true },
    columns: { type: "number" },
    items: {
      type: "array",
      of: {
        icon: { type: "string" },
        title: { type: "string", required: true },
        description: { type: "string" },
        link_url: { type: "string" }
      }
    }
  }
};
