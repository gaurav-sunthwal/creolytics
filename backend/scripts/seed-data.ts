// Prints the frontend's mock data as JSON, so the backend seed uses the same data as the demo.
import { mockCreators } from "../../frontend/src/data/mock/creators.ts";
import { defaultSettings } from "../../frontend/src/data/mock/index.ts";
import { analystRows, clientRows } from "../../frontend/src/data/mock/team.ts";
import { demoUsers } from "../../frontend/src/config/site.ts";

const count = Number(process.argv[2] ?? 500);
console.log(JSON.stringify({ creators: mockCreators(Date.now(), count), settings: defaultSettings, analysts: analystRows, clients: clientRows, demoUsers }));
