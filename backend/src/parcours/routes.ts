import { Router, type NextFunction, type Request, type RequestHandler, type Response } from "express";
import multer from "multer";
import { requireProfile } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { sendError } from "../utils/http.js";
import { createParcoursService } from "./service.js";
import type { ParcoursStore } from "./store.js";
import { MAX_STEP_FILE_BYTES } from "./validation.js";
import { ParcoursError } from "./types.js";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_STEP_FILE_BYTES, files: 1 } });

function fail(res: Response, error: unknown) {
  if (error instanceof ParcoursError) {
    return res.status(error.status).json({ code: error.code, message: error.message });
  }
  console.log("Parcours request failed.", error instanceof Error ? error.message : error);
  return sendError(res, 500, "FORM_FAILED", "Could not complete this request.");
}

function sendFile(res: Response, file: { mimeType: string; fileName: string; contentBase64: string; sizeBytes: number }, download: boolean) {
  const bytes = Buffer.from(file.contentBase64, "base64");
  res.setHeader("Content-Type", file.mimeType || "application/octet-stream");
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Disposition",
    `${download ? "attachment" : "inline"}; filename="${file.fileName.replace(/"/g, "")}"`,
  );
  res.setHeader("Content-Length", String(bytes.length));
  return res.send(bytes);
}

export function createParcoursRoutes(options: {
  getStore: () => ParcoursStore | null;
  authenticate: RequestHandler[];
}) {
  const studentRoutes = Router();
  const adminRoutes = Router();
  const studentOnly = [...options.authenticate, requireRole("student")];
  const adminOnly = [...options.authenticate, requireRole("admin")];

  function service() {
    const store = options.getStore();
    if (!store) {
      throw new ParcoursError(503, "SCHEMA_MISSING", "Restart the API after DATABASE_URL is set so Prisma can create the missing tables.");
    }
    return createParcoursService(store);
  }

  function handle(handler: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
    return async (req, res) => {
      try {
        await handler(req, res);
      } catch (error) {
        fail(res, error);
      }
    };
  }

  studentRoutes.get(
    "/",
    ...studentOnly,
    handle(async (req, res) => {
      res.json(await service().listStudent(requireProfile(req).id));
    }),
  );

  studentRoutes.get(
    "/institutions",
    ...studentOnly,
    handle(async (_req, res) => {
      const institutions = await service().listInstitutions();
      res.json({
        institutions: institutions.map(({ searchText: _searchText, ...item }) => item),
      });
    }),
  );

  studentRoutes.get(
    "/files/:fileId",
    ...studentOnly,
    handle(async (req, res) => {
      const file = await service().studentFile(requireProfile(req).id, String(req.params.fileId || ""));
      sendFile(res, file, req.query.download === "1");
    }),
  );

  studentRoutes.get(
    "/:id",
    ...studentOnly,
    handle(async (req, res) => {
      res.json(await service().getStudentStep(requireProfile(req).id, String(req.params.id || "")));
    }),
  );

  studentRoutes.post(
    "/:id/submit",
    ...studentOnly,
    handle(async (req, res) => {
      res.json(await service().submit(requireProfile(req).id, String(req.params.id || ""), req.body?.answers));
    }),
  );

  studentRoutes.post(
    "/:id/files",
    ...studentOnly,
    (req: Request, res: Response, next: NextFunction) => {
      upload.single("file")(req, res, (error: unknown) => {
        if (error) {
          return sendError(res, 400, "VALIDATION", "The file must be 10 MB or smaller.");
        }
        next();
      });
    },
    handle(async (req, res) => {
      if (!req.file) {
        throw new ParcoursError(400, "VALIDATION", "Choose a file to upload.");
      }
      const saved = await service().upload(
        requireProfile(req).id,
        String(req.params.id || ""),
        String(req.body?.fieldKey || ""),
        req.file,
      );
      res.json(saved);
    }),
  );

  adminRoutes.get(
    "/steps",
    ...adminOnly,
    handle(async (_req, res) => {
      res.json(await service().adminSteps());
    }),
  );
  adminRoutes.post(
    "/steps",
    ...adminOnly,
    handle(async (req, res) => {
      res.status(201).json(await service().createStep(req.body));
    }),
  );
  adminRoutes.put(
    "/steps/:id",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(await service().updateStep(String(req.params.id || ""), req.body));
    }),
  );
  adminRoutes.delete(
    "/steps/:id",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(await service().deleteStep(String(req.params.id || "")));
    }),
  );
  adminRoutes.post(
    "/steps/:id/move",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(await service().moveStep(String(req.params.id || ""), req.body?.direction));
    }),
  );
  adminRoutes.put(
    "/settings",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(
        await service().saveSettings({
          contactEmail: req.body?.contactEmail,
          contactPhone: req.body?.contactPhone,
          universityUnlockStepIds: req.body?.universityUnlockStepIds,
          anabinUnlockStepIds: req.body?.anabinUnlockStepIds,
          roadmapUnlockStepIds: req.body?.roadmapUnlockStepIds,
        }),
      );
    }),
  );
  adminRoutes.get(
    "/queue",
    ...adminOnly,
    handle(async (req, res) => {
      res.json({
        items: await service().queue({
          q: String(req.query.q || ""),
          stepId: String(req.query.stepId || ""),
        }),
      });
    }),
  );
  adminRoutes.get(
    "/submissions/:studentId/:stepId",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(await service().submission(String(req.params.studentId || ""), String(req.params.stepId || "")));
    }),
  );
  adminRoutes.post(
    "/submissions/:studentId/:stepId/verify",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(await service().verify(requireProfile(req).id, String(req.params.studentId || ""), String(req.params.stepId || "")));
    }),
  );
  adminRoutes.post(
    "/submissions/:studentId/:stepId/changes",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(
        await service().requestChanges(
          requireProfile(req).id,
          String(req.params.studentId || ""),
          String(req.params.stepId || ""),
          req.body?.comment,
        ),
      );
    }),
  );
  adminRoutes.get(
    "/progress",
    ...adminOnly,
    handle(async (req, res) => {
      res.json({
        items: await service().progress({
          q: String(req.query.q || ""),
          status: String(req.query.status || ""),
          stepId: String(req.query.stepId || ""),
        }),
      });
    }),
  );
  adminRoutes.get(
    "/students/:id",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(await service().studentDetail(String(req.params.id || "")));
    }),
  );
  adminRoutes.post(
    "/students/:id/steps/:stepId/unlock",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(
        await service().manual(
          requireProfile(req).id,
          String(req.params.id || ""),
          String(req.params.stepId || ""),
          "unlock",
          req.body?.note,
        ),
      );
    }),
  );
  adminRoutes.post(
    "/students/:id/steps/:stepId/complete",
    ...adminOnly,
    handle(async (req, res) => {
      res.json(
        await service().manual(
          requireProfile(req).id,
          String(req.params.id || ""),
          String(req.params.stepId || ""),
          "complete",
          req.body?.note,
        ),
      );
    }),
  );
  adminRoutes.get(
    "/files/:fileId",
    ...adminOnly,
    handle(async (req, res) => {
      const file = await service().adminFile(String(req.params.fileId || ""));
      sendFile(res, file, req.query.download === "1");
    }),
  );

  return { studentRoutes, adminRoutes };
}
