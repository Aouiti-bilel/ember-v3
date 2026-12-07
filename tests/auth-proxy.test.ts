import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "../proxy";

const privateRoutes = [
  "/dashboard", "/appointments", "/appointments/new", "/appointments/appointment-id",
  "/appointments/appointment-id/edit", "/calendar", "/clinic-hours", "/patients",
  "/patients/new", "/patients/patient-id", "/patients/patient-id/edit", "/waiting-room",
];

describe("application authentication proxy", () => {
  it("allows the public landing page without a session", () => {
    const response = proxy(new NextRequest("http://localhost:3000/"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(["en", "fr", "ar"]) ("redirects an unauthenticated %s request without changing its locale cookie", (locale) => {
    const request = new NextRequest("http://localhost:3000/patients?view=all", {
      headers: { cookie: `ember-v3-locale=${locale}` },
    });
    const response = proxy(request);

    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/sign-in");
    expect(request.cookies.get("ember-v3-locale")?.value).toBe(locale);
  });

  it.each(privateRoutes)("redirects unauthenticated direct access to %s", (route) => {
    const response = proxy(new NextRequest(`http://localhost:3000${route}`));
    expect(response.status).toBe(307);
    expect(new URL(response.headers.get("location")!).pathname).toBe("/sign-in");
  });

  it("allows sign-in through when no session cookie exists", () => {
    const response = proxy(new NextRequest("http://localhost:3000/sign-in"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("allows the temporary sign-up page through when no session cookie exists", () => {
    const response = proxy(new NextRequest("http://localhost:3000/sign-up"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it.each(privateRoutes)("allows %s with a session cookie through to server-side validation", (route) => {
    const request = new NextRequest(`http://localhost:3000${route}`, {
      headers: { cookie: "better-auth.session_token=untrusted-placeholder" },
    });
    const response = proxy(request);
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("leaves Better Auth endpoints available for sign-in and sign-out", () => {
    const response = proxy(new NextRequest("http://localhost:3000/api/auth/sign-in/email", { method: "POST" }));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
