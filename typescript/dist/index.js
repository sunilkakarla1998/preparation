"use strict";
/**
 * TYPESCRIPT CONCEPT: Entry point
 *
 * The entry point is minimal — it just calls createApp().
 * This keeps the main file clean and lets app.ts handle all setup.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const app_1 = require("./app");
// CONCEPT: Top-level async/await (requires Node 14.8+)
(0, app_1.createApp)().catch((err) => {
    console.error('Failed to start app:', err);
    process.exit(1);
});
//# sourceMappingURL=index.js.map