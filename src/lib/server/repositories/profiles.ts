import "server-only";
import { queryDb } from "@/lib/server/db";
import type { ProfileSummary, UserProfile } from "@/types";
import type { ProfileUpdateInput } from "@/lib/validation/auth";

type ProfileRow = {
  id: string;
  email: string | null;
  handle: string | null;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  default_mode: UserProfile["defaultMode"];
  app_role: UserProfile["appRole"];
  active_organization_id: string | null;
  onboarding_complete: boolean | null;
  created_at: string | null;
  phone: string | null;
  notification_preferences: Record<string, boolean> | null;
};

export type ProfileRecord = Omit<
  UserProfile,
  "memberships" | "pendingInvitations" | "ownedAgents"
>;

function mapProfileSummary(row: ProfileRow): ProfileSummary {
  return {
    id: row.id,
    email: row.email ?? undefined,
    handle: row.handle ?? undefined,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? undefined,
    appRole: row.app_role,
  };
}

function mapProfileRecord(row: ProfileRow): ProfileRecord {
  return {
    ...mapProfileSummary(row),
    email: row.email ?? "",
    bio: row.bio ?? undefined,
    defaultMode: row.default_mode,
    appRole: row.app_role,
    activeOrganizationId: row.active_organization_id ?? undefined,
    onboardingComplete: row.onboarding_complete ?? false,
    createdAt: row.created_at ?? undefined,
    phone: row.phone ?? undefined,
    notificationPreferences: row.notification_preferences as { email: boolean; sms: boolean } | undefined,
  };
}

async function getProfileRowById(profileId: string) {
  const result = await queryDb<ProfileRow>(
    `
      select
        id,
        email,
        handle,
        display_name,
        avatar_url,
        bio,
        default_mode,
        app_role::text as app_role,
        active_organization_id::text,
        (metadata->>'onboardingComplete')::boolean as onboarding_complete,
        created_at::text,
        phone,
        notification_preferences
      from public.profiles
      where id = $1
      limit 1
    `,
    [profileId]
  );

  return result.rows[0] ?? null;
}

export async function upsertProfileFromAuthUser(profileId: string) {
  const result = await queryDb<ProfileRow>(
    `
      select
        id,
        email,
        handle,
        display_name,
        avatar_url,
        bio,
        default_mode,
        app_role::text as app_role,
        active_organization_id::text,
        (metadata->>'onboardingComplete')::boolean as onboarding_complete,
        created_at::text,
        phone,
        notification_preferences
      from public.upsert_profile_from_auth_user($1)
    `,
    [profileId]
  );

  if (!result.rowCount) {
    throw new Error("Unable to sync profile from auth user.");
  }

  return mapProfileRecord(result.rows[0]);
}

export async function getProfileById(profileId: string) {
  const row = await getProfileRowById(profileId);
  return row ? mapProfileRecord(row) : null;
}

export async function getProfileSummaryById(profileId: string) {
  const row = await getProfileRowById(profileId);
  return row ? mapProfileSummary(row) : null;
}

export async function updateProfile(
  profileId: string,
  input: ProfileUpdateInput
) {
  const result = await queryDb<ProfileRow>(
    `
      update public.profiles
      set
        display_name = $2,
        handle = nullif($3, ''),
        bio = nullif($4, ''),
        avatar_url = nullif($5, ''),
        default_mode = $6,
        phone = nullif($7, ''),
        notification_preferences = coalesce($8::jsonb, notification_preferences),
        updated_at = timezone('utc', now())
      where id = $1
      returning
        id,
        email,
        handle,
        display_name,
        avatar_url,
        bio,
        default_mode,
        app_role::text as app_role,
        active_organization_id::text,
        (metadata->>'onboardingComplete')::boolean as onboarding_complete,
        created_at::text,
        phone,
        notification_preferences
    `,
    [
      profileId,
      input.displayName,
      input.handle ?? "",
      input.bio ?? "",
      input.avatarUrl ?? "",
      input.defaultMode,
      input.phone ?? "",
      input.notificationPreferences ? JSON.stringify(input.notificationPreferences) : null,
    ]
  );

  if (!result.rowCount) {
    throw new Error("Profile not found.");
  }

  return mapProfileRecord(result.rows[0]);
}

export async function markOnboardingComplete(profileId: string) {
  await queryDb(
    `
      update public.profiles
      set
        metadata = jsonb_set(coalesce(metadata, '{}'), '{onboardingComplete}', 'true'),
        updated_at = timezone('utc', now())
      where id = $1
    `,
    [profileId]
  );
}

export async function setProfileActiveOrganization(
  profileId: string,
  organizationId: string | null
) {
  const result = await queryDb<ProfileRow>(
    `
      update public.profiles
      set
        active_organization_id = $2,
        updated_at = timezone('utc', now())
      where id = $1
      returning
        id,
        email,
        handle,
        display_name,
        avatar_url,
        bio,
        default_mode,
        app_role::text as app_role,
        active_organization_id::text,
        (metadata->>'onboardingComplete')::boolean as onboarding_complete,
        created_at::text,
        phone,
        notification_preferences
    `,
    [profileId, organizationId]
  );

  if (!result.rowCount) {
    throw new Error("Profile not found.");
  }

  return mapProfileRecord(result.rows[0]);
}
