const NAME = "@borgonove/ui";

/**
 * Vite plugin for the apps that use this package. It is published as source
 * (JSX, CSS and images), so Vite has to process it like the app's own code.
 */
export default function borgonoveUi() {
  return {
    name: NAME,
    config: () => ({
      optimizeDeps: { exclude: [NAME] },
      ssr: { noExternal: [NAME] },
      // One copy of each, also when the package is linked from another folder.
      resolve: {
        dedupe: ["react", "react-dom", "react-router-dom", "react-i18next", "i18next", "i18next-browser-languagedetector"],
      },
    }),
  };
}
