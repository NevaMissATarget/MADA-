import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The gateway in front of the preview sends a different Host header —
  // allow it so the dev server does not reject the request.
  allowedDevOrigins: ["*"],
};

export default nextConfig;
