import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Three.js scenes change their objects on every frame, outside React.
    files: ["components/three/**"],
    rules: { "react-hooks/refs": "off", "react-hooks/immutability": "off" },
  },
  globalIgnores([".next/**", "next-env.d.ts"]),
]);
