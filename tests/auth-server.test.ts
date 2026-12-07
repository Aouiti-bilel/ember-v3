import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  headers: vi.fn(),
  getSession: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/navigation", () => ({
  redirect: (destination: string) => { throw new Error(`REDIRECT:${destination}`); },
}));
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api: { getSession: mocks.getSession } }) }));

import { getRequestSession, redirectAuthenticatedUserFromSignIn, requireAuthenticatedSession } from "@/lib/auth-server";

describe("server-side session enforcement", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.headers.mockResolvedValue(new Headers({ cookie: "better-auth.session_token=opaque" }));
  });

  it("passes request headers to Better Auth for a current validated session", async () => {
    const session = { user: { id: "synthetic-user" }, session: { id: "active-session" } };
    mocks.getSession.mockResolvedValue(session);

    await expect(requireAuthenticatedSession()).resolves.toBe(session);
    expect(mocks.getSession).toHaveBeenCalledWith({ headers: expect.any(Headers) });
  });

  it.each(["missing", "expired", "revoked"])("redirects a %s session before protected work", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(requireAuthenticatedSession()).rejects.toThrow("REDIRECT:/sign-in");
  });

  it("redirects an already authenticated visitor away from sign-in", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "synthetic-user" }, session: { id: "active-session" } });
    await expect(redirectAuthenticatedUserFromSignIn()).rejects.toThrow("REDIRECT:/dashboard");
  });

  it("does not redirect an unauthenticated visitor from sign-in", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(redirectAuthenticatedUserFromSignIn()).resolves.toBeUndefined();
  });

  it("returns null for an unauthenticated request without trusting client state", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(getRequestSession()).resolves.toBeNull();
  });
});
