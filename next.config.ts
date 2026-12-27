import type { NextConfig } from "next";

const config: NextConfig = {
	poweredByHeader: false,
	devIndicators: false,
	agentRules: false,
	redirects: async () => [{ source: "/", destination: "/ar", permanent: false }],
};

export default config;
