// bun scripts/convert-content.ts <folder>
//
// Converts a private content folder from its first shape (channels/ and items/) to networks and shows.
// Nothing is deleted. Run "bun run check:content <folder>" afterwards.

import fs from "node:fs";
import path from "node:path";

import { convertContent } from "../src/lib/matcha/convert";

const named = process.argv[2];
if (!named || !fs.existsSync(path.resolve(named))) {
  console.log("Give the folder to convert: bun scripts/convert-content.ts path/to/your/content");
  process.exit(1);
}
for (const line of convertContent(path.resolve(named))) console.log(line);
