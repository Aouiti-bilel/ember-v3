import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./globals.css", import.meta.url), "utf8");
const mark = readFileSync(new URL("./ember-mark.tsx", import.meta.url), "utf8");

function variablesFor(selector: string) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = css.match(new RegExp(`${escaped}\\s*\\{([^}]+)\\}`))?.[1];
  if (!block) throw new Error(`Missing CSS token block: ${selector}`);
  return Object.fromEntries(Array.from(block.matchAll(/(--[\w-]+):\s*(#[\da-fA-F]{3,8})/g), ([, name, value]) => [name, value]));
}

function linearChannel(value: number) {
  const normalized = value / 255;
  return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const value = hex.slice(1);
  const full = value.length === 3 ? [...value].map((digit) => digit + digit).join("") : value;
  const channels = [0, 2, 4].map((index) => linearChannel(Number.parseInt(full.slice(index, index + 2), 16)));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrast(foreground: string, background: string) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function expectReadableText(tokens: Record<string, string>, foreground: string, background: string) {
  expect(contrast(tokens[foreground], tokens[background]), `${foreground} on ${background}`).toBeGreaterThanOrEqual(4.5);
}

describe("semantic theme tokens", () => {
  const light = variablesFor(":root");
  const dark = variablesFor('html[data-theme="dark"]');

  it("keeps light-theme text and status colors readable", () => {
    expectReadableText(light, "--ink", "--paper");
    expectReadableText(light, "--muted", "--paper");
    expectReadableText(light, "--accent-foreground", "--accent");
    expectReadableText(light, "--status-success", "--status-success-soft");
    expectReadableText(light, "--status-warning", "--status-warning-soft");
    expectReadableText(light, "--status-danger", "--status-danger-soft");
    expectReadableText(light, "--status-neutral", "--status-neutral-soft");
    expectReadableText(light, "--status-info", "--status-info-soft");
    expect(contrast(light["--focus-ring"], light["--paper"])).toBeGreaterThanOrEqual(3);
  });

  it("keeps dark-theme text and status colors readable", () => {
    expectReadableText(dark, "--ink", "--paper");
    expectReadableText(dark, "--muted", "--paper");
    expectReadableText(dark, "--accent-foreground", "--accent");
    expectReadableText(dark, "--status-success", "--status-success-soft");
    expectReadableText(dark, "--status-warning", "--status-warning-soft");
    expectReadableText(dark, "--status-danger", "--status-danger-soft");
    expectReadableText(dark, "--status-neutral", "--status-neutral-soft");
    expectReadableText(dark, "--status-info", "--status-info-soft");
    expect(contrast(dark["--focus-ring"], dark["--paper"])).toBeGreaterThanOrEqual(3);
  });

  it("uses the approved rounded geometric Ember mark without the retired leaf mark", () => {
    expect(mark).toContain('<rect x="2" y="16" width="16" height="16" rx="5"');
    expect(mark).toContain('<rect x="30" y="16" width="16" height="16" rx="5"');
    expect(mark).toContain('fill="#36A9E8"');
    expect(mark).not.toContain("<path");
    expect(mark).toContain(">Ember</span>");
  });
});
