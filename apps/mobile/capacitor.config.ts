import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "ai.sasith.alphatrading",
  appName: "ALPHA TRADING",
  webDir: "../web/dist",
  server: {
    // For local dev, point to the running web dev server. For production, leave
    // androidScheme https and bundle the web build (webDir) so the app works offline
    // against the deployed API at api.alpha-trading.app.
    androidScheme: "https",
  },
  android: {
    backgroundColor: "#0b0d12",
    allowMixedContent: false,
  },
};

export default config;