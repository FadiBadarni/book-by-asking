import type { NextConfig } from "next";

const config: NextConfig = {
	poweredByHeader: false,
	devIndicators: false,
	// Both would have the dev server write an AGENTS.md of its own into the repository.
	agentRules: false,
	experimental: { agentUpgrade: false },
	agentRules: false,
	redirects: async () => [{ source: "/", destination: "/ar", permanent: false }],
};

export default config;
