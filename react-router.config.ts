import type { Config } from "@react-router/dev/config";

export default {
  // SPA mode: Roomify runs fully in the browser (Puter.js + TensorFlow.js),
  // so we build plain static files and host them anywhere (Netlify)
  ssr: false,
} satisfies Config;
