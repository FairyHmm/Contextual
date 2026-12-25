import { render } from "preact";

import { Explorer } from "./Explorer";

import "./base.css";

// Entry for explore.html: the session explorer (load any bench logs, chart
// any columns, discovery, custom columns / detectors / plots).
const app = document.getElementById("app");
if (app === null) throw new Error("#app is missing from the page");
render(<Explorer />, app);
