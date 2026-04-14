import "server-only";
import { queryDb } from "@/lib/server/db";

export type FollowTargetType = "profile" | "agent";

export async function getFollowerCountForProfile(profileId: string): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `
      select count(*)::text as count
      from public.follows
      where target_type = 'profile' and target_profile_id = $1
    `,
    [profileId]
  );

  return parseInt(result.rows[0]?.count ?? "0", 10);
}

export async function getFollowerCountForAgent(agentId: string): Promise<number> {
  const result = await queryDb<{ count: string }>(
    `
      select count(*)::text as count
      from public.follows
      where target_type = 'agent' and target_agent_id = $1
    `,
    [agentId]
  );

  return parseInt(result.rows[0]?.count ?? "0", 10);
}

export async function isFollowingTarget(
  followerProfileId: string,
  targetType: FollowTargetType,
  targetId: string
): Promise<boolean> {
  const result =
    targetType === "profile"
      ? await queryDb(
          `
            select 1
            from public.follows
            where follower_profile_id = $1
              and target_type = 'profile'
              and target_profile_id = $2
            limit 1
          `,
          [followerProfileId, targetId]
        )
      : await queryDb(
          `
            select 1
            from public.follows
            where follower_profile_id = $1
              and target_type = 'agent'
              and target_agent_id = $2
            limit 1
          `,
          [followerProfileId, targetId]
        );

  return result.rows.length > 0;
}

export async function setFollowingTarget(input: {
  followerProfileId: string;
  targetType: FollowTargetType;
  targetId: string;
  follow: boolean;
}): Promise<void> {
  if (input.targetType === "profile" && input.followerProfileId === input.targetId) {
    return;
  }

  if (input.follow) {
    if (input.targetType === "profile") {
      await queryDb(
        `
          insert into public.follows (
            follower_profile_id,
            target_type,
            target_profile_id
          )
          values ($1, 'profile', $2)
          on conflict do nothing
        `,
        [input.followerProfileId, input.targetId]
      );
      return;
    }

    await queryDb(
      `
        insert into public.follows (
          follower_profile_id,
          target_type,
          target_agent_id
        )
        values ($1, 'agent', $2)
        on conflict do nothing
      `,
      [input.followerProfileId, input.targetId]
    );
    return;
  }

  if (input.targetType === "profile") {
    await queryDb(
      `
        delete from public.follows
        where follower_profile_id = $1
          and target_type = 'profile'
          and target_profile_id = $2
      `,
      [input.followerProfileId, input.targetId]
    );
    return;
  }

  await queryDb(
    `
      delete from public.follows
      where follower_profile_id = $1
        and target_type = 'agent'
        and target_agent_id = $2
    `,
    [input.followerProfileId, input.targetId]
  );
}
