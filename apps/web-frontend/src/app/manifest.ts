import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Moksha Harvest — Pure • Natural • Authentic",
    short_name: "Moksha Harvest",
    description: "Homemade pickles, traditional Karnataka chutney powders, natural food powders, freeze-dried fruits, and millets.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F3E7",
    theme_color: "#0B3825",
    icons: [
      {
        src: "/images/brand/moksha-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
