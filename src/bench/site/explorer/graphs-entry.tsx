import "./graphs.css";
import { render } from "preact";

import { BenchGraphs } from "./BenchGraphs";

// Entry for graphs.html: mount the graphs page into #app, following the
// session named by ?session= (or the latest stored session when absent).
const app = document.getElementById("app");
if (app === null) throw new Error("#app is missing from the page");
const sessionId = new URLSearchParams(location.search).get("session");
render(<BenchGraphs sessionId={sessionId} />, app);
