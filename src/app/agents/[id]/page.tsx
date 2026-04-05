import { notFound } from "next/navigation";
import { AgentProfileView } from "@/components/agents/AgentProfileView";
import { getAgentById, listTasksForAgent } from "@/lib/server/repositories/agents";

export default async function AgentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [agent, tasks] = await Promise.all([
    getAgentById(id),
    listTasksForAgent(id),
  ]);

  if (!agent) {
    notFound();
  }

  return <AgentProfileView agent={agent} tasks={tasks} />;
}
