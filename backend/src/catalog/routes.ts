import { Router, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import multer from "multer";
import { requireProfile } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { sendError } from "../utils/http.js";
import { createCatalogService, type CatalogService } from "./service.js";
import type { CatalogStore } from "./store.js";
import { CatalogError, invalid, type Logo } from "./types.js";
import { MAX_LOGO_BYTES } from "./validation.js";

type Handler = (service: CatalogService, req: Request, res: Response) => Promise<unknown>;

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_LOGO_BYTES, files: 1 } });

function fail(res: Response, error: unknown) {
  if (error instanceof CatalogError) {
    return res.status(error.status).json({ code: error.code, message: error.message, fields: error.fields });
  }
  console.log("Catalog request failed.", error instanceof Error ? error.message : error);
  return sendError(res, 500, "CATALOG_FAILED", "Could not complete this request.");
}

const id = (req: Request) => String(req.params.id ?? "");

function sendLogo(res: Response, logo: Logo, cache: string) {
  res.setHeader("Content-Type", logo.mimeType);
  res.setHeader("Cache-Control", cache);
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  res.send(logo.bytes);
}

export function createCatalogRoutes(options: {
  getStore: () => CatalogStore | null;
  authenticate: RequestHandler[];
}) {
  let cached: { store: CatalogStore; service: CatalogService } | null = null;

  function handle(handler: Handler, status = 200): RequestHandler {
    return async (req, res) => {
      const store = options.getStore();
      if (!store) {
        sendError(res, 503, "CATALOG_UNAVAILABLE", "The catalogue needs DATABASE_URL to be set on the server.");
        return;
      }
      if (cached?.store !== store) cached = { store, service: createCatalogService(store) };
      try {
        const result = await handler(cached.service, req, res);
        if (!res.headersSent) res.status(status).json(result ?? { ok: true });
      } catch (error) {
        fail(res, error);
      }
    };
  }

  const publicRoutes = Router();
  publicRoutes.get("/", handle((s) => s.publicCatalog()));
  publicRoutes.get("/programs/:id", handle((s, req) => s.publicProgram(id(req))));
  publicRoutes.get(
    "/logos/:id",
    handle(async (s, req, res) => sendLogo(res, await s.publicLogo(id(req)), "public, max-age=86400")),
  );

  const studentRoutes = Router();
  studentRoutes.use(...options.authenticate, requireRole("student"));
  const student = (req: Request) => requireProfile(req).id;
  studentRoutes.get("/", handle(async (s, req) => ({ choices: await s.listChoices(student(req)) })));
  studentRoutes.post("/", handle(async (s, req) => ({ choice: await s.addChoice(student(req), req.body) }), 201));
  studentRoutes.delete("/:id", handle((s, req) => s.removeChoice(student(req), id(req))));

  const adminRoutes = Router();
  adminRoutes.use(...options.authenticate, requireRole("admin"));

  adminRoutes.get("/universities", handle(async (s) => ({ universities: await s.listUniversities() })));
  adminRoutes.post("/universities", handle((s, req) => s.createUniversity(req.body), 201));
  adminRoutes.get("/universities/:id", handle((s, req) => s.getUniversity(id(req))));
  adminRoutes.patch("/universities/:id", handle((s, req) => s.updateUniversity(id(req), req.body)));
  adminRoutes.delete(
    "/universities/:id",
    handle((s, req) => s.deleteUniversity(id(req), req.query.confirmPrograms)),
  );
  adminRoutes.get(
    "/universities/:id/logo",
    handle(async (s, req, res) => sendLogo(res, await s.adminLogo(id(req)), "private, no-cache")),
  );
  adminRoutes.post(
    "/universities/:id/logo",
    (req: Request, res: Response, next: NextFunction) => {
      upload.single("file")(req, res, (error: unknown) => {
        if (error) {
          fail(res, invalid({ logo: error instanceof multer.MulterError && error.code === "LIMIT_FILE_SIZE" ? "image_size" : "invalid" }));
          return;
        }
        next();
      });
    },
    handle((s, req) => s.setLogo(id(req), req.file?.buffer)),
  );
  adminRoutes.delete("/universities/:id/logo", handle((s, req) => s.removeLogo(id(req))));

  adminRoutes.post("/universities/:id/programs", handle((s, req) => s.createProgram(id(req), req.body), 201));
  adminRoutes.put("/universities/:id/programs/order", handle((s, req) => s.reorderPrograms(id(req), req.body)));
  adminRoutes.patch("/programs/:id", handle((s, req) => s.updateProgram(id(req), req.body)));
  adminRoutes.post("/programs/:id/duplicate", handle((s, req) => s.duplicateProgram(id(req)), 201));
  adminRoutes.delete("/programs/:id", handle((s, req) => s.deleteProgram(id(req))));

  adminRoutes.get("/tests", handle(async (s) => ({ tests: await s.listTests() })));
  adminRoutes.post("/tests", handle((s, req) => s.createTest(req.body), 201));
  adminRoutes.patch("/tests/:id", handle((s, req) => s.updateTest(id(req), req.body)));
  adminRoutes.delete("/tests/:id", handle((s, req) => s.deleteTest(id(req))));

  adminRoutes.get("/fields", handle(async (s) => ({ fields: await s.listFields() })));
  adminRoutes.post("/fields", handle((s, req) => s.createField(req.body), 201));
  adminRoutes.put("/fields/order", handle((s, req) => s.reorderFields(req.body)));
  adminRoutes.patch("/fields/:id", handle((s, req) => s.updateField(id(req), req.body)));
  adminRoutes.delete("/fields/:id", handle((s, req) => s.deleteField(id(req), req.query.confirm)));

  return { publicRoutes, studentRoutes, adminRoutes };
}
