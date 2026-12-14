// Component tests (T14): npm run test:components. React components run in jsdom with the real
// shared store and the real approval module from public/core/. The browser suites in scripts/
// cover what jsdom cannot: layout, focus order, the native dialog's top layer and the runtime.
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  publicDir: false, // the tests import public/core/ modules by file, as plain modules
  test: {
    environment: "jsdom",
    include: ["tests/components/**/*.test.jsx"],
    setupFiles: ["tests/components/setup.js"],
    restoreMocks: true,
    execArgv: ["--no-experimental-webstorage"], // jsdom provides localStorage, not Node
  },
});
