import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Files in public/ (the official runtime, the shared store in public/core/, and later the
// agent files) are served and copied as-is, never bundled: the runtime loads the site's
// actions module by URL with a native import(), so those modules must exist as real files.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
  },
});
