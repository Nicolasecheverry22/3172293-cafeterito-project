import { Router } from "express";
import { settingsController } from "./settings.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { requireAdmin } from "../../middlewares/permission.middleware.js";
import { updateSettingsSchema } from "./settings.schema.js";

// Montado en app.js bajo /api/settings con authenticateToken + loadPermissions.
// Leer: cualquier usuario autenticado (crear/editar orden necesita el total de mesas); los
// datos de auditoría (updatedAt, updatedBy) solo se envían a administradores.
// Modificar: solo administradores.
const router = Router();

router.get("/", settingsController.get);
router.put(
  "/",
  requireAdmin,
  validate({ body: updateSettingsSchema }),
  settingsController.update
);

export default router;
