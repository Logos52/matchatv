import { expect, test } from "bun:test";
import fs from "node:fs";
import path from "node:path";

const OLD = [
  "#a5b886",
  "#b7c49a",
  "#94ab75",
  "#92af85",
  "#869a73",
  "#5e6f3f",
  "#636f47",
  "#596d3d",
  "#546e47",
  "#586a45",
  "#e8ede0",
  "#ecf0e5",
  "#e3e9db",
  "#e3eadf",
  "#e0e5db",
  "#222916",
  "#232915",
  "#222a17",
  "#1f2a19",
  "#212a17",
];

const ROOTS = ["src", "design.md", "README.md"];
const SKIP = new Set(["node_modules", ".next", "data"]);

function files(at: string): string[] {
  const full = path.join(process.cwd(), at);
  if (!fs.existsSync(full)) return [];
  if (fs.statSync(full).isFile()) return [full];
  return fs.readdirSync(full).flatMap((name) => (SKIP.has(name) ? [] : files(path.join(at, name))));
}

test("the old muted green is gone from the look", () => {
  const found: string[] = [];
  for (const file of ROOTS.flatMap(files)) {
    if (!/\.(css|ts|tsx|svg|md)$/.test(file) || file.endsWith("accent.test.ts")) continue;
    const text = fs.readFileSync(file, "utf8").toLowerCase();
    for (const value of OLD) if (text.includes(value)) found.push(`${path.relative(process.cwd(), file)}: ${value}`);
  }
  expect(found).toEqual([]);
});

test("the accent tokens are the ones the stylesheet uses", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "src", "app", "matcha.css"), "utf8");
  for (const token of ["--accent:", "--accent-hover:", "--accent-contrast:", "--accent-focus:", "--accent-tint:", "--accent-text:"]) expect(css.includes(token)).toBe(true);
});
