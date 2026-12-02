/** Serves the gallery page with Bun's HTML bundler, rebuilding on change. */
import gallery from "./index.html";

const server = Bun.serve({
  port: Number(process.env.PORT ?? 4174),
  routes: { "/": gallery },
  development: true,
});

console.log(`Gallery on ${server.url}`);
