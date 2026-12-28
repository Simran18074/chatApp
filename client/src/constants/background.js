import bgImage from "../assets/firstBackground.png";

export const appBackgroundStyle = {
  backgroundImage: `url(${bgImage})`,
  backgroundSize: "cover",
  backgroundPosition: "center",
};

export const THEMES = [
  {
    id: "default",
    name: "Gupshup Classic",
    description: "Original app wallpaper",
    style: appBackgroundStyle,
  },
  {
    id: "midnight",
    name: "Midnight Aurora",
    description: "Deep indigo & violet",
    style: {
      background:
        "linear-gradient(135deg, #0f172a 0%, #1e1b4b 50%, #312e81 100%)",
    },
  },
  {
    id: "ocean",
    name: "Ocean Glass",
    description: "Deep teal & slate",
    style: {
      background:
        "linear-gradient(135deg, #042f2e 0%, #0f172a 50%, #164e63 100%)",
    },
  },
  {
    id: "sunset",
    name: "Velvet Dusk",
    description: "Plum & rose glow",
    style: {
      background:
        "linear-gradient(135deg, #1f102e 0%, #4c1d95 50%, #831843 100%)",
    },
  },
  {
    id: "emerald",
    name: "Forest Mist",
    description: "Emerald & charcoal",
    style: {
      background:
        "linear-gradient(135deg, #022c22 0%, #064e3b 50%, #0f172a 100%)",
    },
  },
  {
    id: "obsidian",
    name: "Obsidian Minimal",
    description: "Sleek dark monochrome",
    style: {
      background:
        "linear-gradient(135deg, #09090b 0%, #18181b 50%, #27272a 100%)",
    },
  },
];

export const getThemeStyle = (themeId) => {
  const found = THEMES.find((t) => t.id === themeId);
  return found ? found.style : appBackgroundStyle;
};
