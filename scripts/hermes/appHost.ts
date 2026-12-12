#!/usr/bin/env bun
import { join } from "node:path";
import { runAppHost } from "../../src/mcp/apps/logApp/index.ts";

const root = join(import.meta.dir, "..", "..");
void runAppHost({ root, chdir: true, exit: (code) => process.exit(code) }).done;
