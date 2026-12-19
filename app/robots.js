export default function robots() {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/dashboard/",
          "/api/",
          "/encuesta/",
          "/dgii-intake/",
          "/reset-password",
          "/forgot-password",
        ],
      },
    ],
    sitemap: "https://www.giganet-srl.com/sitemap.xml",
  };
}
