// backend/src/features/permissions/permissions.routes.js
// Montado en app.js bajo /api/permissions con authenticateToken + loadPermissions.

import { Router } from "express";
import { permissionsController } from "./permissions.controller.js";
import { requireAdmin } from "../../middlewares/permission.middleware.js";

// Solo administradores (superusuario o grupo Administrador).
const router = Router();

router.get("/", requireAdmin, permissionsController.getAll);

export default router;
