import { fileURLToPath } from "node:url";

/** Goes in Tailwind's `content`, so the classes used by the menu and footer are generated. */
export const uiContent = fileURLToPath(new URL("./src/", import.meta.url)).replaceAll("\\", "/") + "**/*.{js,jsx}";
