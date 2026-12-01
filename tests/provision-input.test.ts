import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { readProvisionInput } from "../scripts/provision-input.mjs";

function inputStream() {
  return new PassThrough();
}

describe("local provisioning stdin parser", () => {
  it("collects all chunks through EOF and normalizes the accepted email", async () => {
    const stream = inputStream();
    const pending = readProvisionInput(stream);
    stream.write('{"email":"Cabinet.Local@example.test",');
    stream.end('"password":"a-long-local-password"}');

    await expect(pending).resolves.toEqual({
      email: "cabinet.local@example.test",
      password: "a-long-local-password",
    });
  });

  it("rejects malformed or incomplete JSON without echoing its contents", async () => {
    const malformed = inputStream();
    const malformedResult = readProvisionInput(malformed);
    malformed.end('{"password":"secret-fragment');
    await expect(malformedResult).rejects.toThrow("Input must be one complete JSON object.");

    const incomplete = inputStream();
    const incompleteResult = readProvisionInput(incomplete);
    incomplete.end('{"email":"cabinet.local@example.test"}');
    await expect(incompleteResult).rejects.toThrow("Password must contain 12 to 128 characters");
  });

  it("rejects addresses outside the reserved example.test domain", async () => {
    const stream = inputStream();
    const result = readProvisionInput(stream);
    stream.end(JSON.stringify({ email: "example.test@cabinet.com", password: "a-long-local-password" }));
    await expect(result).rejects.toThrow("reserved example.test domain");
  });
});
