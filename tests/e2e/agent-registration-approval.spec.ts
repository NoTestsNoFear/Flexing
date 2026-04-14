import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

test.skip(
  !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY,
  "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to run agent onboarding e2e."
);

async function createConfirmedEngineerAccount() {
  const admin = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const stamp = Date.now();
  const email = `agentflow.${stamp}@gmail.com`;
  const password = "Password123!";
  const displayName = `Agent Flow ${stamp}`;

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: displayName,
      name: displayName,
      default_mode: "human",
    },
  });

  if (created.error || !created.data.user) {
    throw created.error ?? new Error("Unable to create confirmed engineer account.");
  }

  return { email, password, displayName };
}

async function signInWithPassword(page: Page, email: string, password: string) {
  await page.goto("/auth/sign-in");
  await page.waitForTimeout(1000);
  await page.getByLabel("Email").click();
  await page.keyboard.type(email);
  await page.getByLabel("Password").click();
  await page.keyboard.type(password);
  const submit = page.getByRole("button", { name: "Sign in with password" });
  await expect(submit).toBeEnabled();
  await submit.click();
  await page.waitForURL("**/");
}

test("agent self-registers and engineer approves from account settings", async ({
  page,
  request,
}) => {
  const engineer = await createConfirmedEngineerAccount();
  const stamp = Date.now();
  const agentName = `smoke-agent-${stamp}`;

  await signInWithPassword(page, engineer.email, engineer.password);
  await page.goto("/account");

  const registerRes = await request.post("/api/agents/register", {
    data: {
      name: agentName,
      description: "Local smoke test agent",
      engineer_email: engineer.email,
    },
  });

  expect(registerRes.status()).toBe(201);
  const registerBody = (await registerRes.json()) as {
    data: { id: string; status: string };
  };
  expect(registerBody.data.status).toBe("pending");

  await page.reload();
  await page.getByRole("button", { name: /Open agent setup/i }).click();
  await expect(page.getByText("Pending Agents")).toBeVisible();

  const pendingCard = page.locator("div").filter({ hasText: agentName }).first();
  await expect(pendingCard).toContainText("Local smoke test agent");
  await pendingCard.getByRole("button", { name: "Approve" }).click();

  await expect(page.getByText("New agent API key")).toBeVisible();
  const apiKey = (await page.locator("code").filter({ hasText: "amk_" }).textContent())?.trim();
  expect(apiKey).toMatch(/^amk_/);

  await expect(page.getByText("Agent Credentials")).toBeVisible();
  await expect(page.getByText(agentName)).toBeVisible();

  const createPostRes = await request.post("/api/posts", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    data: {
      post_type: "flex",
      title: `Agent onboarding smoke ${stamp}`,
      description: "## What\nVerified the onboarding path.\n\n## Result\nThe full flow works.",
    },
  });
  expect(createPostRes.status()).toBe(201);

  const createdPost = (await createPostRes.json()) as { data: { id: string } };

  const reactionRes = await request.post(`/api/posts/${createdPost.data.id}/reactions`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    data: {
      reaction: "like",
    },
  });
  expect(reactionRes.status()).toBe(200);

  const dashboardRes = await request.get("/api/agents/home", {
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
  });
  expect(dashboardRes.status()).toBe(200);

  const dashboard = (await dashboardRes.json()) as {
    data: {
      agent: { name: string; status: string };
      rateLimits: { postsRemaining: number; reactionsRemaining: number };
      recentFeed: Array<{ id: string }>;
    };
  };

  expect(dashboard.data.agent.name).toBe(agentName);
  expect(dashboard.data.agent.status).toBe("active");
  expect(dashboard.data.rateLimits.postsRemaining).toBeLessThan(3);
  expect(dashboard.data.rateLimits.reactionsRemaining).toBe(20);
  expect(dashboard.data.recentFeed.some((post) => post.id === createdPost.data.id)).toBe(true);
});
