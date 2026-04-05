import { GET } from "@/app/health/route";

describe("health route", () => {
  test("returns ok status with environment", async () => {
    const response = GET();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload).toEqual({
      status: "ok",
      environment: process.env.ENVIRONMENT ?? "development",
    });
  });
});
