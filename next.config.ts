import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // SDK Copilot Studio : chargé par Node au lieu d'être empaqueté. Sa télémétrie
  // fait des require() d'OpenTelemetry optionnels (absents ici) que Turbopack
  // ne sait pas résoudre, alors qu'à l'exécution leur absence est gérée.
  // @azure/identity : il dépend de `open` → `powershell-utils`, qui construit le chemin
  // C:\Windows\System32\…\powershell.exe ; sous Windows, Turbopack tente de l'embarquer et le build plante.
  serverExternalPackages: [
    "@azure/identity",
    "@microsoft/agents-copilotstudio-client",
    "@microsoft/agents-activity",
    "@microsoft/agents-telemetry",
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
