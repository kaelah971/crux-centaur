import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    // Legacy single-page routes → the five-tab information architecture.
    // Query params not present in the destination (asset, thesis, filter, …) are
    // passed through by Next's redirect handling.
    return [
      {
        source: "/radar",
        has: [{ type: "query", key: "thesis" }],
        destination: "/terminal?open=1",
        permanent: false,
      },
      { source: "/radar", destination: "/terminal", permanent: false },
      { source: "/watchbook", destination: "/portfolio?tab=paper", permanent: false },
      { source: "/ledger", destination: "/portfolio?tab=ledger", permanent: false },
    ];
  },
  experimental: {
    // Keep recently visited app tabs in the client router cache so switching back is instant.
    staleTimes: {
      dynamic: 30,
      static: 180,
    },
  },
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
