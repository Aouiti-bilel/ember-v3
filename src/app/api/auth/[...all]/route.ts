import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";

export const runtime = "nodejs";

const ALLOWED_ENDPOINT_METHODS: Readonly<Record<string, readonly string[]>> = {
  "/get-session": ["GET"],
  "/sign-in/email": ["POST"],
  "/sign-up/email": ["POST"],
  "/sign-out": ["POST"],
};

const AUTH_BASE_PATH = "/api/auth";

function endpointPath(request: Request) {
  const pathname = new URL(request.url).pathname;
  if (!pathname.startsWith(`${AUTH_BASE_PATH}/`)) return null;
  return pathname.slice(AUTH_BASE_PATH.length);
}

async function handleAllowedMethod(request: Request, method: string) {
  const path = endpointPath(request);
  const allowedMethods = path ? ALLOWED_ENDPOINT_METHODS[path] : undefined;

  if (!allowedMethods) {
    return Response.json({ error: "Not Found" }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  if (!allowedMethods.includes(method)) {
    return Response.json(
      { error: "Method Not Allowed" },
      { status: 405, headers: { Allow: allowedMethods.join(", "), "Cache-Control": "no-store" } },
    );
  }

  const handlers = toNextJsHandler(getAuth());
  if (method === "GET") return handlers.GET(request);
  return handlers.POST(request);
}

export function GET(request: Request) {
  return handleAllowedMethod(request, "GET");
}

export function POST(request: Request) {
  return handleAllowedMethod(request, "POST");
}

export function HEAD(request: Request) {
  return handleAllowedMethod(request, "HEAD");
}

export function OPTIONS(request: Request) {
  return handleAllowedMethod(request, "OPTIONS");
}

export function PUT(request: Request) {
  return handleAllowedMethod(request, "PUT");
}

export function PATCH(request: Request) {
  return handleAllowedMethod(request, "PATCH");
}

export function DELETE(request: Request) {
  return handleAllowedMethod(request, "DELETE");
}
