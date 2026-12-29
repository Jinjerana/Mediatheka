import { Router } from "express";
import {
  openapi,
  page,
  swaggerUiBundle,
  swaggerUiCss,
} from "./docs.controller.ts";

// Public: no session needed. Only the files the page loads are served, so any
// other path under /docs answers 404 "Route not found".
export const docsRouter = Router();

docsRouter.get("/", page);
docsRouter.get("/openapi.yaml", openapi);
docsRouter.get("/swagger-ui.css", swaggerUiCss);
docsRouter.get("/swagger-ui-bundle.js", swaggerUiBundle);
