import "server-only";
import { queryDb, withDbTransaction } from "@/lib/server/db";
import type {
  OrganizationInvitation,
  OrganizationMembership,
  OrganizationRole,
  OrganizationSummary,
  ProfileSummary,
} from "@/types";
import type {
  CreateOrganizationInput,
  InviteOrganizationMemberInput,
  UpdateOrganizationMembershipInput,
} from "@/lib/validation/auth";
import { recordAuditEventWithClient } from "@/lib/server/repositories/audit";
import { setProfileActiveOrganization } from "@/lib/server/repositories/profiles";

type OrganizationRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
};

type MembershipRow = {
  membership_id: string;
  role: OrganizationRole;
  created_at: string;
  organization_id: string;
  organization_slug: string;
  organization_name: string;
  organization_description: string | null;
};

type InvitationRow = {
  id: string;
  email: string;
  role: OrganizationRole;
  status: OrganizationInvitation["status"];
  expires_at: string;
  created_at: string;
  organization_id: string;
  organization_slug: string;
  organization_name: string;
  organization_description: string | null;
};

type OrganizationMemberRow = {
  membership_id: string;
  role: OrganizationRole;
  created_at: string;
  id: string;
  email: string | null;
  handle: string | null;
  display_name: string;
  avatar_url: string | null;
  app_role: ProfileSummary["appRole"];
};

export interface OrganizationMember extends ProfileSummary {
  membershipId: string;
  role: OrganizationRole;
  createdAt: string;
}

export class OrganizationAccessError extends Error {}
export class OrganizationInvitationError extends Error {}

function mapOrganization(row: OrganizationRow): OrganizationSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description ?? undefined,
  };
}

function mapMembership(row: MembershipRow): OrganizationMembership {
  return {
    id: row.membership_id,
    role: row.role,
    createdAt: row.created_at,
    organization: mapOrganization({
      id: row.organization_id,
      slug: row.organization_slug,
      name: row.organization_name,
      description: row.organization_description,
    }),
  };
}

function mapInvitation(row: InvitationRow): OrganizationInvitation {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    organization: mapOrganization({
      id: row.organization_id,
      slug: row.organization_slug,
      name: row.organization_name,
      description: row.organization_description,
    }),
  };
}

function mapOrganizationMember(row: OrganizationMemberRow): OrganizationMember {
  return {
    id: row.id,
    email: row.email ?? undefined,
    handle: row.handle ?? undefined,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? undefined,
    appRole: row.app_role,
    membershipId: row.membership_id,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function listOrganizationMembershipsForProfile(profileId: string) {
  const result = await queryDb<MembershipRow>(
    `
      select
        memberships.id::text as membership_id,
        memberships.role::text as role,
        memberships.created_at::text,
        organizations.id::text as organization_id,
        organizations.slug as organization_slug,
        organizations.name as organization_name,
        organizations.description as organization_description
      from public.organization_memberships as memberships
      join public.organizations
        on organizations.id = memberships.organization_id
      where memberships.profile_id = $1
      order by organizations.name asc
    `,
    [profileId]
  );

  return result.rows.map(mapMembership);
}

export async function listPendingInvitationsForEmail(email: string) {
  const result = await queryDb<InvitationRow>(
    `
      select
        invitations.id::text,
        invitations.email,
        invitations.role::text as role,
        invitations.status::text as status,
        invitations.expires_at::text,
        invitations.created_at::text,
        organizations.id::text as organization_id,
        organizations.slug as organization_slug,
        organizations.name as organization_name,
        organizations.description as organization_description
      from public.organization_invitations as invitations
      join public.organizations
        on organizations.id = invitations.organization_id
      where lower(invitations.email) = lower($1)
      order by invitations.created_at desc
    `,
    [email]
  );

  return result.rows.map(mapInvitation);
}

export async function getOrganizationMembershipRole(
  organizationId: string,
  profileId: string
) {
  const result = await queryDb<{ role: OrganizationRole }>(
    `
      select role::text as role
      from public.organization_memberships
      where organization_id = $1
        and profile_id = $2
      limit 1
    `,
    [organizationId, profileId]
  );

  return result.rows[0]?.role ?? null;
}

export async function listOrganizationMembers(organizationId: string) {
  const result = await queryDb<OrganizationMemberRow>(
    `
      select
        memberships.id::text as membership_id,
        memberships.role::text as role,
        memberships.created_at::text,
        profiles.id::text,
        profiles.email,
        profiles.handle,
        profiles.display_name,
        profiles.avatar_url,
        profiles.app_role::text as app_role
      from public.organization_memberships as memberships
      join public.profiles
        on profiles.id = memberships.profile_id
      where memberships.organization_id = $1
      order by
        case memberships.role
          when 'owner' then 0
          when 'admin' then 1
          else 2
        end,
        profiles.display_name asc
    `,
    [organizationId]
  );

  return result.rows.map(mapOrganizationMember);
}

export async function createOrganization(
  input: CreateOrganizationInput,
  profileId: string
) {
  return withDbTransaction(async (client) => {
    const organizationResult = await client.query<OrganizationRow>(
      `
        insert into public.organizations (
          slug,
          name,
          description,
          created_by_profile_id
        )
        values ($1, $2, nullif($3, ''), $4)
        returning
          id::text,
          slug,
          name,
          description
      `,
      [input.slug, input.name, input.description ?? "", profileId]
    );

    const organization = organizationResult.rows[0];

    await client.query(
      `
        insert into public.organization_memberships (
          organization_id,
          profile_id,
          role
        )
        values ($1, $2, 'owner')
      `,
      [organization.id, profileId]
    );

    await client.query(
      `
        update public.profiles
        set
          active_organization_id = coalesce(active_organization_id, $2),
          updated_at = timezone('utc', now())
        where id = $1
      `,
      [profileId, organization.id]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId: profileId,
      organizationId: organization.id,
      action: "organization.created",
      entityType: "organization",
      entityId: organization.id,
      metadata: { slug: organization.slug, name: organization.name },
    });

    return mapOrganization(organization);
  });
}

export async function inviteOrganizationMember(
  organizationId: string,
  input: InviteOrganizationMemberInput,
  invitedByProfileId: string
) {
  return withDbTransaction(async (client) => {
    const existingMembership = await client.query<{ id: string }>(
      `
        select memberships.id::text as id
        from public.organization_memberships as memberships
        join public.profiles
          on profiles.id = memberships.profile_id
        where memberships.organization_id = $1
          and lower(profiles.email) = lower($2)
        limit 1
      `,
      [organizationId, input.email]
    );

    if (existingMembership.rowCount) {
      throw new OrganizationInvitationError(
        "That user is already a member of the organization."
      );
    }

    const existingInvite = await client.query<{ id: string }>(
      `
        select id::text
        from public.organization_invitations
        where organization_id = $1
          and lower(email) = lower($2)
          and status = 'pending'
        limit 1
      `,
      [organizationId, input.email]
    );

    let invitationId: string;

    if (existingInvite.rowCount) {
      invitationId = existingInvite.rows[0].id;

      await client.query(
        `
          update public.organization_invitations
          set
            role = $3,
            invited_by_profile_id = $4,
            expires_at = timezone('utc', now()) + interval '14 days',
            updated_at = timezone('utc', now()),
            status = 'pending'
          where id = $1
            and organization_id = $2
        `,
        [invitationId, organizationId, input.role, invitedByProfileId]
      );
    } else {
      const invitationResult = await client.query<{ id: string }>(
        `
          insert into public.organization_invitations (
            organization_id,
            email,
            role,
            invited_by_profile_id
          )
          values ($1, $2, $3, $4)
          returning id::text
        `,
        [organizationId, input.email, input.role, invitedByProfileId]
      );

      invitationId = invitationResult.rows[0].id;
    }

    await recordAuditEventWithClient(client, {
      actorProfileId: invitedByProfileId,
      organizationId,
      action: "organization.invitation.created",
      entityType: "organization_invitation",
      entityId: invitationId,
      metadata: { email: input.email, role: input.role },
    });

    return invitationId;
  });
}

export async function acceptOrganizationInvitation(
  invitationId: string,
  profileId: string,
  email: string
) {
  return withDbTransaction(async (client) => {
    const invitationResult = await client.query<{
      organization_id: string;
      role: OrganizationRole;
      email: string;
      status: OrganizationInvitation["status"];
      expires_at: string;
    }>(
      `
        select
          organization_id::text,
          role::text as role,
          email,
          status::text as status,
          expires_at::text
        from public.organization_invitations
        where id = $1
        limit 1
        for update
      `,
      [invitationId]
    );

    if (!invitationResult.rowCount) {
      throw new OrganizationInvitationError("Invitation not found.");
    }

    const invitation = invitationResult.rows[0];

    if (invitation.status !== "pending") {
      throw new OrganizationInvitationError("Invitation is no longer pending.");
    }

    if (new Date(invitation.expires_at).getTime() < Date.now()) {
      await client.query(
        `
          update public.organization_invitations
          set
            status = 'expired',
            responded_at = timezone('utc', now()),
            updated_at = timezone('utc', now())
          where id = $1
        `,
        [invitationId]
      );

      throw new OrganizationInvitationError("Invitation has expired.");
    }

    if (invitation.email.toLowerCase() !== email.toLowerCase()) {
      throw new OrganizationInvitationError(
        "Invitation email does not match the signed-in user."
      );
    }

    await client.query(
      `
        insert into public.organization_memberships (
          organization_id,
          profile_id,
          role
        )
        values ($1, $2, $3)
        on conflict (organization_id, profile_id)
        do update set
          role = excluded.role,
          updated_at = timezone('utc', now())
      `,
      [invitation.organization_id, profileId, invitation.role]
    );

    await client.query(
      `
        update public.organization_invitations
        set
          status = 'accepted',
          accepted_by_profile_id = $2,
          responded_at = timezone('utc', now()),
          updated_at = timezone('utc', now())
        where id = $1
      `,
      [invitationId, profileId]
    );

    await client.query(
      `
        update public.profiles
        set
          active_organization_id = coalesce(active_organization_id, $2),
          updated_at = timezone('utc', now())
        where id = $1
      `,
      [profileId, invitation.organization_id]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId: profileId,
      organizationId: invitation.organization_id,
      action: "organization.invitation.accepted",
      entityType: "organization_invitation",
      entityId: invitationId,
      metadata: { role: invitation.role },
    });

    return invitation.organization_id;
  });
}

export async function setActiveOrganizationForProfile(
  profileId: string,
  organizationId: string | null
) {
  if (!organizationId) {
    return setProfileActiveOrganization(profileId, null);
  }

  const membershipRole = await getOrganizationMembershipRole(
    organizationId,
    profileId
  );

  if (!membershipRole) {
    throw new OrganizationAccessError(
      "You are not a member of that organization."
    );
  }

  return setProfileActiveOrganization(profileId, organizationId);
}

export async function updateOrganizationMembershipRole(
  organizationId: string,
  targetProfileId: string,
  input: UpdateOrganizationMembershipInput,
  actorProfileId: string,
  actorAppRole: ProfileSummary["appRole"] = "user"
) {
  return withDbTransaction(async (client) => {
    const actorMembership = await client.query<{ role: OrganizationRole }>(
      `
        select role::text as role
        from public.organization_memberships
        where organization_id = $1
          and profile_id = $2
        limit 1
      `,
      [organizationId, actorProfileId]
    );

    const actorRole = actorMembership.rows[0]?.role ?? null;

    if (actorAppRole !== "admin" && !actorRole) {
      throw new OrganizationAccessError(
        "You do not have permission to manage organization roles."
      );
    }

    if (
      actorAppRole !== "admin" &&
      actorRole !== "owner" &&
      actorRole !== "admin"
    ) {
      throw new OrganizationAccessError(
        "You do not have permission to manage organization roles."
      );
    }

    const targetMembership = await client.query<{ role: OrganizationRole }>(
      `
        select role::text as role
        from public.organization_memberships
        where organization_id = $1
          and profile_id = $2
        limit 1
        for update
      `,
      [organizationId, targetProfileId]
    );

    if (!targetMembership.rowCount) {
      throw new OrganizationAccessError("Membership not found.");
    }

    const currentRole = targetMembership.rows[0].role;

    if (actorAppRole !== "admin") {
      if (actorRole === "admin" && (currentRole === "owner" || input.role === "owner")) {
        throw new OrganizationAccessError(
          "Only owners can assign or change owner roles."
        );
      }
    }

    if (currentRole === "owner" && input.role !== "owner") {
      const ownerCount = await client.query<{ count: string }>(
        `
          select count(*)::text as count
          from public.organization_memberships
          where organization_id = $1
            and role = 'owner'
        `,
        [organizationId]
      );

      if (Number(ownerCount.rows[0]?.count ?? 0) <= 1) {
        throw new OrganizationAccessError(
          "Organizations must retain at least one owner."
        );
      }
    }

    await client.query(
      `
        update public.organization_memberships
        set
          role = $3,
          updated_at = timezone('utc', now())
        where organization_id = $1
          and profile_id = $2
      `,
      [organizationId, targetProfileId, input.role]
    );

    await recordAuditEventWithClient(client, {
      actorProfileId,
      organizationId,
      action: "organization.membership.role_updated",
      entityType: "organization_membership",
      entityId: targetProfileId,
      metadata: { role: input.role },
    });
  });
}
