function parseProvisionInput(input, onPassword = () => {}) {
  let parsed;
  try {
    parsed = JSON.parse(input);
  } catch {
    throw new Error("Input must be one complete JSON object.");
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Input must be one complete JSON object.");
  }
  if (typeof parsed.password === "string") onPassword(parsed.password);
  if (typeof parsed.email !== "string" || !/^[^\s@]+@example\.test$/i.test(parsed.email.trim())) {
    throw new Error("Account email must be a valid address in the reserved example.test domain.");
  }
  if (typeof parsed.password !== "string" || parsed.password.length < 12 || parsed.password.length > 128 || /[\r\n]/.test(parsed.password)) {
    throw new Error("Password must contain 12 to 128 characters and no line breaks.");
  }
  return { email: parsed.email.trim().toLowerCase(), password: parsed.password };
}

/** Collects all UTF-8 input from a Node Readable until its end event. */
function readProvisionInput(stream, onPassword) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.once("error", reject);
    stream.once("end", () => {
      try {
        resolve(parseProvisionInput(chunks.join(""), onPassword));
      } catch (error) {
        reject(error);
      }
    });
  });
}

export { parseProvisionInput, readProvisionInput };
