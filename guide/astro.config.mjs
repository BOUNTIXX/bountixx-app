import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";

const REPO = "https://github.com/BOUNTIXX/bountixx-app";

export default defineConfig({
  site: "https://bountixx.github.io",
  base: "/bountixx-app",
  // Keeps the addresses the guide has always had, such as /players.html.
  build: { format: "file" },
  integrations: [
    starlight({
      title: "Bountixx guide",
      description: "How Bountixx works, for players, organisers, sponsors and developers.",
      logo: { src: "./src/assets/logo.png", alt: "" },
      favicon: "/logo.png",
      customCss: ["./src/styles/bountixx.css"],
      social: [
        { icon: "external", label: "Live site", href: "https://bountixx-app.vercel.app" },
        { icon: "github", label: "GitHub", href: "https://github.com/BOUNTIXX" },
      ],
      editLink: { baseUrl: `${REPO}/edit/main/guide/` },
      sidebar: [
        { label: "Start here", items: [{ label: "What Bountixx is", link: "/" }] },
        { label: "How it works", items: ["how-it-works", "money"] },
        { label: "Use it", items: ["players", "organisers", "sponsors"] },
        {
          label: "Build with it",
          items: ["developer-setup", "contract-reference", "sdk-reference", "api-reference", "contributing"],
        },
      ],
    }),
  ],
});
