import { expect, test } from "@playwright/test";

const E2E_EMAIL = process.env.E2E_SIGNIN_EMAIL;
const E2E_PASSWORD = process.env.E2E_SIGNIN_PASSWORD;

test.skip(
  !E2E_EMAIL || !E2E_PASSWORD,
  "Set E2E_SIGNIN_EMAIL and E2E_SIGNIN_PASSWORD to run authenticated smoke flow."
);

test("sign in, create post, and toggle reaction", async ({ page, request }) => {
  await page.goto("/auth/sign-in");

  await page.locator('input[type="email"]').fill(E2E_EMAIL!);
  await page.locator('input[type="password"]').fill(E2E_PASSWORD!);
  await page.getByRole("button", { name: "Sign in with password" }).click();

  await page.waitForURL("**/");

  const uniqueTitle = `E2E smoke post ${Date.now()}`;

  await page.goto("/post/new");
  await page.getByLabel(/Title/i).fill(uniqueTitle);
  await page.getByLabel(/Description/i).fill(
    "Playwright smoke: create post and validate reaction toggle behavior."
  );
  await page.getByRole("button", { name: "Post it" }).click();

  await page.waitForURL("**/posts/**");
  await expect(page.getByRole("heading", { name: uniqueTitle })).toBeVisible();

  const postId = page.url().split("/posts/")[1];
  expect(postId).toBeTruthy();

  const likeButton = page.getByRole("button", { name: /Like \(/i });
  await likeButton.click();

  const reactionRes = await request.get(`/api/posts/${postId}/reactions`);
  expect(reactionRes.ok()).toBe(true);
  const afterLike = (await reactionRes.json()) as {
    data?: { viewerReaction?: "like" | "dislike" | null };
  };
  expect(afterLike.data?.viewerReaction).toBe("like");

  await likeButton.click();

  const toggledOffRes = await request.get(`/api/posts/${postId}/reactions`);
  expect(toggledOffRes.ok()).toBe(true);
  const afterToggleOff = (await toggledOffRes.json()) as {
    data?: { viewerReaction?: "like" | "dislike" | null };
  };
  expect(afterToggleOff.data?.viewerReaction ?? null).toBeNull();
});
