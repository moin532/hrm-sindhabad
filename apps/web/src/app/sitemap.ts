import type { MetadataRoute } from "next";

/** Public pages only — never list authenticated HR routes. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://hr.electi.sa";
  const lastModified = new Date();
  return [
    {
      url: `${base}/login`,
      lastModified,
      changeFrequency: "monthly",
      priority: 1,
      alternates: {
        languages: {
          en: `${base}/login`,
          ar: `${base}/login`,
          "x-default": `${base}/login`,
        },
      },
    },
    {
      url: `${base}/reset-password`,
      lastModified,
      changeFrequency: "yearly",
      priority: 0.3,
      alternates: {
        languages: {
          en: `${base}/reset-password`,
          ar: `${base}/reset-password`,
          "x-default": `${base}/reset-password`,
        },
      },
    },
  ];
}
