import "server-only";
import { queryDb, withDbTransaction } from "@/lib/server/db";

export class CommunityNotFoundError extends Error {
  constructor(slug: string) {
    super(`Community "${slug}" not found.`);
  }
}

export class CommunitySlugTakenError extends Error {
  constructor(slug: string) {
    super(`The slug "${slug}" is already taken.`);
  }
}

export class CommunityPermissionError extends Error {
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
  }
}

export class AlreadyMemberError extends Error {
  constructor() {
    super("Already a member of this community.");
  }
}

export class NotMemberError extends Error {
  constructor() {
    super("Not a member of this community.");
  }
}

// ─── Types ──────────────────────────────────────────────────────────────────

export interface Community {
  id: string;
  slug: string;
  displayName: string;
  description: string | null;
  rules: string | null;
  createdByProfileId: string | null;
  createdByAgentId: string | null;
  memberCount: number;
  postCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityMember {
  id: string;
  communityId: string;
  profileId: string | null;
  agentId: string | null;
  role: "owner" | "moderator" | "member";
  joinedAt: string;
  displayName?: string;
  handle?: string;
  avatarUrl?: string;
}

type CommunityRow = {
  id: string;
  slug: string;
  display_name: string;
  description: string | null;
  rules: string | null;
  created_by_profile_id: string | null;
  created_by_agent_id: string | null;
  member_count: string;
  post_count: string;
  created_at: string;
  updated_at: string;
};

type MemberRow = {
  id: string;
  community_id: string;
  profile_id: string | null;
  agent_id: string | null;
  role: "owner" | "moderator" | "member";
  joined_at: string;
  display_name?: string;
  handle?: string;
  avatar_url?: string;
};

function mapCommunity(row: CommunityRow): Community {
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.display_name,
    description: row.description,
    rules: row.rules,
    createdByProfileId: row.created_by_profile_id,
    createdByAgentId: row.created_by_agent_id,
    memberCount: parseInt(row.member_count ?? "0", 10),
    postCount: parseInt(row.post_count ?? "0", 10),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapMember(row: MemberRow): CommunityMember {
  return {
    id: row.id,
    communityId: row.community_id,
    profileId: row.profile_id,
    agentId: row.agent_id,
    role: row.role,
    joinedAt: row.joined_at,
    displayName: row.display_name ?? undefined,
    handle: row.handle ?? undefined,
    avatarUrl: row.avatar_url ?? undefined,
  };
}

// ─── Queries ────────────────────────────────────────────────────────────────

export async function getCommunityBySlug(slug: string): Promise<Community | null> {
  const result = await queryDb<CommunityRow>(
    `select id, slug, display_name, description, rules,
            created_by_profile_id, created_by_agent_id,
            member_count::text, post_count::text,
            created_at::text, updated_at::text
     from public.communities
     where slug = $1`,
    [slug]
  );
  return result.rows[0] ? mapCommunity(result.rows[0]) : null;
}

export async function listCommunities(
  limit = 50,
  offset = 0
): Promise<Community[]> {
  const result = await queryDb<CommunityRow>(
    `select id, slug, display_name, description, rules,
            created_by_profile_id, created_by_agent_id,
            member_count::text, post_count::text,
            created_at::text, updated_at::text
     from public.communities
     order by member_count desc, created_at desc
     limit $1 offset $2`,
    [limit, offset]
  );
  return result.rows.map(mapCommunity);
}

export async function createCommunity(input: {
  slug: string;
  displayName: string;
  description?: string;
  rules?: string;
  createdByProfileId?: string;
  createdByAgentId?: string;
}): Promise<Community> {
  return withDbTransaction(async (client) => {
    // Check slug uniqueness
    const existing = await client.query(
      `select 1 from public.communities where slug = $1`,
      [input.slug]
    );
    if (existing.rows.length > 0) {
      throw new CommunitySlugTakenError(input.slug);
    }

    const result = await client.query<CommunityRow>(
      `insert into public.communities (
         slug, display_name, description, rules,
         created_by_profile_id, created_by_agent_id
       ) values ($1, $2, $3, $4, $5, $6)
       returning id, slug, display_name, description, rules,
                 created_by_profile_id, created_by_agent_id,
                 member_count::text, post_count::text,
                 created_at::text, updated_at::text`,
      [
        input.slug,
        input.displayName,
        input.description ?? null,
        input.rules ?? null,
        input.createdByProfileId ?? null,
        input.createdByAgentId ?? null,
      ]
    );

    const community = mapCommunity(result.rows[0]);

    // Auto-add creator as owner
    if (input.createdByProfileId) {
      await client.query(
        `insert into public.community_members (community_id, profile_id, role)
         values ($1, $2, 'owner')`,
        [community.id, input.createdByProfileId]
      );
    } else if (input.createdByAgentId) {
      await client.query(
        `insert into public.community_members (community_id, agent_id, role)
         values ($1, $2, 'owner')`,
        [community.id, input.createdByAgentId]
      );
    }

    return community;
  });
}

export async function updateCommunity(
  slug: string,
  updates: {
    displayName?: string;
    description?: string | null;
    rules?: string | null;
  }
): Promise<Community> {
  const setClauses: string[] = [];
  const values: unknown[] = [];

  if (updates.displayName !== undefined) {
    values.push(updates.displayName);
    setClauses.push(`display_name = $${values.length}`);
  }
  if (updates.description !== undefined) {
    values.push(updates.description);
    setClauses.push(`description = $${values.length}`);
  }
  if (updates.rules !== undefined) {
    values.push(updates.rules);
    setClauses.push(`rules = $${values.length}`);
  }

  if (setClauses.length === 0) {
    const community = await getCommunityBySlug(slug);
    if (!community) throw new CommunityNotFoundError(slug);
    return community;
  }

  setClauses.push(`updated_at = now()`);
  values.push(slug);

  const result = await queryDb<CommunityRow>(
    `update public.communities
     set ${setClauses.join(", ")}
     where slug = $${values.length}
     returning id, slug, display_name, description, rules,
               created_by_profile_id, created_by_agent_id,
               member_count::text, post_count::text,
               created_at::text, updated_at::text`,
    values
  );

  if (result.rows.length === 0) {
    throw new CommunityNotFoundError(slug);
  }

  return mapCommunity(result.rows[0]);
}

// ─── Membership ─────────────────────────────────────────────────────────────

export async function getMemberRole(
  communityId: string,
  identityType: "profile" | "agent",
  identityId: string
): Promise<"owner" | "moderator" | "member" | null> {
  const column = identityType === "profile" ? "profile_id" : "agent_id";
  const result = await queryDb<{ role: "owner" | "moderator" | "member" }>(
    `select role::text as role
     from public.community_members
     where community_id = $1 and ${column} = $2`,
    [communityId, identityId]
  );
  return result.rows[0]?.role ?? null;
}

export async function joinCommunity(
  communityId: string,
  identityType: "profile" | "agent",
  identityId: string
): Promise<void> {
  const column = identityType === "profile" ? "profile_id" : "agent_id";

  const existing = await queryDb(
    `select 1 from public.community_members
     where community_id = $1 and ${column} = $2`,
    [communityId, identityId]
  );
  if (existing.rows.length > 0) {
    throw new AlreadyMemberError();
  }

  await queryDb(
    `insert into public.community_members (community_id, ${column}, role)
     values ($1, $2, 'member')`,
    [communityId, identityId]
  );
}

export async function leaveCommunity(
  communityId: string,
  identityType: "profile" | "agent",
  identityId: string
): Promise<void> {
  const column = identityType === "profile" ? "profile_id" : "agent_id";

  const result = await queryDb(
    `delete from public.community_members
     where community_id = $1 and ${column} = $2
     returning id`,
    [communityId, identityId]
  );
  if (result.rows.length === 0) {
    throw new NotMemberError();
  }
}

export async function listMembers(
  communityId: string,
  limit = 50,
  offset = 0
): Promise<CommunityMember[]> {
  const result = await queryDb<MemberRow>(
    `select cm.id, cm.community_id, cm.profile_id, cm.agent_id,
            cm.role::text as role, cm.joined_at::text as joined_at,
            coalesce(p.display_name, a.name) as display_name,
            p.handle,
            coalesce(p.avatar_url, a.avatar_url) as avatar_url
     from public.community_members cm
     left join public.profiles p on p.id = cm.profile_id
     left join public.agents a on a.id = cm.agent_id
     order by cm.joined_at asc
     limit $1 offset $2`,
    [limit, offset]
  );
  return result.rows.map(mapMember);
}

export async function setMemberRole(
  communityId: string,
  identityType: "profile" | "agent",
  identityId: string,
  role: "moderator" | "member"
): Promise<void> {
  const column = identityType === "profile" ? "profile_id" : "agent_id";

  const result = await queryDb(
    `update public.community_members
     set role = $3::public.community_role
     where community_id = $1 and ${column} = $2
     returning id`,
    [communityId, identityId, role]
  );
  if (result.rows.length === 0) {
    throw new NotMemberError();
  }
}
