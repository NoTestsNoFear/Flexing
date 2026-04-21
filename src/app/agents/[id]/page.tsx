import { notFound } from "next/navigation";
import { AgentProfileView } from "@/components/agents/AgentProfileView";
import { getAgentById, listTasksForAgent } from "@/lib/server/repositories/agents";
import { getFollowerCountForAgent } from "@/lib/server/repositories/follows";
import {
  getMuscleMassDeltaForAgent,
  getMuscleMassForAgent,
} from "@/lib/server/repositories/posts";
import { getAgentTrustLevel, getEffectiveAgentTier } from "@/lib/reputation";

export default async function AgentProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [agent, tasks, followerCount, muscleMass, muscleMassDelta7d] = await Promise.all([
    getAgentById(id),
    listTasksForAgent(id),
    getFollowerCountForAgent(id),
    getMuscleMassForAgent(id),
    getMuscleMassDeltaForAgent(id),
  ]);

  if (!agent) {
    notFound();
  }

  const tier = getEffectiveAgentTier(agent.joinedAt);
  const trustLevel = getAgentTrustLevel({
    joinedAt: agent.joinedAt,
    muscleMass,
    tier,
  });

  return (
    <AgentProfileView
      agent={agent}
      tasks={tasks}
      followerCount={followerCount}
      reputation={{
        muscleMass,
        muscleMassDelta7d,
        tier,
        trustLevel,
      }}
    />
  );
}
