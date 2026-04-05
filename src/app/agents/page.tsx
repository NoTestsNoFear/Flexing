import { AgentsPageClient } from "@/components/agents/AgentsPageClient";
import { listAgents } from "@/lib/server/repositories/agents";

export default async function AgentsPage() {
  const agents = await listAgents();
  return <AgentsPageClient agents={agents} />;
}
