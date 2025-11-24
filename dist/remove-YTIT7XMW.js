#!/usr/bin/env node
import {
  banner
} from "./chunk-HRHXNEZH.js";

// src/commands/remove.ts
import * as clack from "@clack/prompts";
import chalk from "chalk";
var remove = async (options) => {
  const isInteractive = options.interactive !== false;
  if (isInteractive) {
    banner();
    clack.intro(chalk.hex("#4285F4")("REMOVE GDE CONTRIBUTION"));
    clack.log.warn(
      "Note: The Advocu API does not currently support listing or deleting activity drafts via API."
    );
    clack.log.info("Please visit https://advocu.com to manage your contributions.");
    clack.outro(chalk.yellow("Visit Advocu to remove contributions"));
  } else {
    console.log(
      chalk.yellow(
        "Note: The Advocu API does not currently support deleting activity drafts via API."
      )
    );
    console.log(chalk.yellow("Please visit https://advocu.com to manage your contributions."));
  }
};
export {
  remove
};
//# sourceMappingURL=remove-YTIT7XMW.js.map