import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { Request, Response } from "express";

const require = createRequire(import.meta.url);

const OPENAPI_PATH = fileURLToPath(
  new URL("../../docs/openapi.yaml", import.meta.url),
);
const SWAGGER_UI_CSS_PATH = require.resolve("swagger-ui-dist/swagger-ui.css");
const SWAGGER_UI_BUNDLE_PATH =
  require.resolve("swagger-ui-dist/swagger-ui-bundle.js");

// Absolute asset links, so the page works at both /docs and /docs/.
const PAGE_HTML = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Mediatheka API docs</title>
    <link rel="stylesheet" href="/docs/swagger-ui.css" />
  </head>
  <body>
    <div id="swagger-ui"></div>
    <script src="/docs/swagger-ui-bundle.js"></script>
    <script>
      window.ui = SwaggerUIBundle({
        url: "/docs/openapi.yaml",
        dom_id: "#swagger-ui",
        layout: "BaseLayout",
      });
    </script>
  </body>
</html>
`;

export function page(_req: Request, res: Response): void {
  res.type("html").send(PAGE_HTML);
}

export function openapi(_req: Request, res: Response): void {
  res.sendFile(OPENAPI_PATH);
}

export function swaggerUiCss(_req: Request, res: Response): void {
  res.sendFile(SWAGGER_UI_CSS_PATH);
}

export function swaggerUiBundle(_req: Request, res: Response): void {
  res.sendFile(SWAGGER_UI_BUNDLE_PATH);
}
