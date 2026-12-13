import type { MetadataRoute } from "next";

/** Public crawl rules — authenticated HR routes are blocked. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/login", "/reset-password", "/documents/verify/", "/learn/"],
        disallow: [
          "/dashboard",
          "/analytics",
          "/employees",
          "/employee",
          "/payroll",
          "/attendance",
          "/leave",
          "/settings",
          "/companies",
          "/recruitment",
          "/engagement",
          "/tickets",
          "/ai",
          "/api",
        ],
      },
    ],
    sitemap: "https://hr.electi.sa/sitemap.xml",
  };
}
