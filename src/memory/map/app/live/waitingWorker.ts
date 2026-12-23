import { readWaiting } from "../../../../inbox/waiting/client.ts";

const { byPlatform } = readWaiting();
process.stdout.write(JSON.stringify(Object.fromEntries(byPlatform.map(({ platform, waiting }) => [platform, waiting]))));
