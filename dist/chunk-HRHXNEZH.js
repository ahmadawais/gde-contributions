#!/usr/bin/env node

// src/utils/banner.ts
import chalk from "chalk";
var banner = () => {
  console.log(`
${chalk.hex("#4285F4")("  \u2584\u2584\u2584\u2584  ")}${chalk.hex("#0F9D58")(" \u2584\u2584\u2584\u2584  ")}${chalk.hex("#F4B400")(" \u2584\u2584\u2584\u2584\u2584\u2584")}
${chalk.hex("#4285F4")(" \u2588\u2588     ")}${chalk.hex("#0F9D58")(" \u2588\u2588  \u2588\u2588")}${chalk.hex("#F4B400")(" \u2588\u2588    ")}
${chalk.hex("#4285F4")(" \u2588\u2588  \u2584\u2584\u2584")}${chalk.hex("#0F9D58")(" \u2588\u2588  \u2588\u2588")}${chalk.hex("#F4B400")(" \u2588\u2588\u2584\u2584\u2584 ")}
${chalk.hex("#4285F4")(" \u2588\u2588   \u2588\u2588")}${chalk.hex("#0F9D58")(" \u2588\u2588  \u2588\u2588")}${chalk.hex("#F4B400")(" \u2588\u2588    ")}
${chalk.hex("#4285F4")("  \u2580\u2580\u2580\u2580\u2580 ")}${chalk.hex("#0F9D58")(" \u2580\u2580\u2580\u2580  ")}${chalk.hex("#F4B400")(" \u2580\u2580\u2580\u2580\u2580\u2580")}

    ${chalk.hex("#5F6368")("Google Developer")}
        ${chalk.hex("#5F6368")("Experts")}

${chalk.bold("GDE Contributions CLI, by Ahmad Awais")}
	`);
};

export {
  banner
};
//# sourceMappingURL=chunk-HRHXNEZH.js.map