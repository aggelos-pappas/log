import { suggestLinks } from "../../../../people/index";
import { defaultDbPath, openDatabase } from "../../../../storage/schema/client";

const identity = ({ platform, userId, handle, name }: { platform: string; userId: string; handle: string | null; name: string | null }) => ({ platform, userId, handle, name });
const found = suggestLinks(openDatabase(defaultDbPath())).map((one) => ({ a: identity(one.a), b: identity(one.b), probability: one.probability }));
process.stdout.write(JSON.stringify(found));
