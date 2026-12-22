// Stack A (React + TypeScript + Vite) — webDir = 'dist'.
// Keep capacitor.config.ts ONLY (never .js / .json alongside it).
const config = {
  appId: 'com.wavelord.velumiratio',
  appName: "Velumiratio's Castle",
  webDir: 'dist',
  backgroundColor: '#0A0A0A',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#0A0A0A',
    },
  },
};

export default config;
