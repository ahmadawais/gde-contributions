#!/usr/bin/env node
import {
  banner
} from "./chunk-C6NHGT7N.js";

// src/index.ts
import { Command } from "commander";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
var __filename = fileURLToPath(import.meta.url);
var __dirname = dirname(__filename);
var packageJson = JSON.parse(readFileSync(join(__dirname, "../package.json"), "utf-8"));
var program = new Command();
program.name("gde-contributions").description("Log your GDE Contributions to Advocu with the ease of a command line CLI").version(packageJson.version, "-v, --version", "output the version number").helpOption("-h, --help", "display help for command");
program.command("add").alias("a").description("Add a new GDE contribution (interactive by default)").option(
  "-t, --type <type>",
  "activity type (content-creation, public-speaking, workshop, mentoring, product-feedback-given, interaction-with-googlers, stories)"
).option("-T, --title <title>", "contribution title").option("-D, --description <description>", "contribution description").option("-d, --date <date>", "contribution date (YYYY-MM-DD)", (/* @__PURE__ */ new Date()).toISOString().split("T")[0]).option("-u, --url <url>", "contribution URL").option("-c, --content-type <contentType>", "content type (for content-creation)").option("-e, --event-format <eventFormat>", "event format (Virtual, In-Person, Hybrid)").option("-C, --country <country>", "country (for in-person/hybrid events)").option("-i, --in-person-attendees <number>", "in-person attendees", parseInt).option("-a, --attendees <number>", "total attendees", parseInt).option("-r, --readers <number>", "number of readers", parseInt).option("-s, --time-spent <number>", "time spent in minutes", parseInt).option("-p, --product-description <description>", "product description").option("-f, --format <format>", "interaction format").option("-I, --interaction-type <type>", "interaction type").option("-w, --why-is-significant <text>", "why is it significant").option("-S, --significance-type <type>", "significance type").option("-m, --impact <number>", "impact metric", parseInt).option("-x, --no-interactive", "disable interactive mode").action(async (options) => {
  const { add } = await import("./add-E6EOYHME.js");
  await add(options);
});
program.command("remove").alias("r").description("Remove a contribution").option("-i, --id <id>", "contribution ID to remove").option("-x, --no-interactive", "disable interactive mode").action(async (options) => {
  const { remove } = await import("./remove-HNBO5TZ7.js");
  await remove(options);
});
if (process.argv.length === 2) {
  banner();
  program.help();
}
program.parse();
//# sourceMappingURL=index.js.map