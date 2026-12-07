import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { dataPlugin } from "./src/ui/dev/dataPlugin";

// 不設 publicDir 指向 data/：publicDir 會被複製進 dist。
export default defineConfig({ plugins: [react(), dataPlugin()] });
