import { readFile } from "node:fs/promises";
import { getProvider } from "./provider.js";

const diffPath = process.argv[2] || "fixtures/sample.diff";
const diff = await readFile(diffPath, "utf8");
const provider = getProvider();
const result = await provider.review({
  title: "Local PR Sentinel demo",
  body: "Run with `npm run dev -- fixtures/sample.diff`.",
  diff,
});

console.log(
  JSON.stringify(
    {
      provider: provider.name,
      ...result,
    },
    null,
    2,
  ),
);
