// Where Dazzi and its search tool live on this computer. The same tools ship in the Mac app and the Windows app.
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { delimiter, join } from "node:path";

const WINDOWS = process.platform === "win32";
// the Windows installer names its folder itself, so look for the program instead of the folder name
const programs = () => { const at = join(process.env.LOCALAPPDATA || join(homedir(), "AppData/Local"), "Programs"); try { return readdirSync(at).map((d) => join(at, d)).filter((d) => existsSync(join(d, "Dazzi.exe"))); } catch { return []; } };
const USUAL = WINDOWS ? programs() : ["/Applications/Dazzi.app", join(homedir(), "Applications/Dazzi.app")];
const toolsIn = (app) => join(app, WINDOWS ? "resources/tools" : "Contents/Resources/tools");
const APP = [process.env.DAZZI_APP, ...USUAL].find((app) => app && existsSync(toolsIn(app)));

export const TOOLS = APP && toolsIn(APP);
export const NODE = APP && join(TOOLS, WINDOWS ? "node/node.exe" : "node/bin/node");
export const CLI = APP && join(TOOLS, "librarian/dist/cli/index.js");
export const RESTART = WINDOWS ? "set PORT=4800, then start.bat" : "PORT=4800 bash start.sh";

// the search tool calls its neighbours by name, so their folders come first
export function toolEnv(more = {}) {
  const key = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH"; // Windows spells it Path
  return { ...process.env, ...more, [key]: [join(TOOLS, WINDOWS ? "node" : "node/bin"), join(TOOLS, "bin"), process.env[key]].filter(Boolean).join(delimiter) };
}
export const opener = (url) => WINDOWS ? ["cmd", ["/c", "start", "", url]] : ["open", [url]];
