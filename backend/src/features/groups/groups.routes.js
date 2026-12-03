// backend/src/features/groups/groups.routes.js
// Montado en app.js bajo /api/groups con authenticateToken + loadPermissions.

import { Router } from "express";
import { groupsController } from "./groups.controller.js";
import { requireAdmin, requireAdminOrPermission } from "../../middlewares/permission.middleware.js";

const router = Router();

// El listado de grupos también lo necesitan los formularios de usuario para elegir el rol;
// asignar o cambiar roles sigue protegido en user.service.
router.get("/", requireAdminOrPermission(["create_user", "update_user"]), groupsController.getAll);
// Ver y cambiar los permisos de un grupo: solo administradores
router.get("/:groupId/permissions", requireAdmin, groupsController.getPermissionsByGroupId);
router.put("/:groupId/permissions", requireAdmin, groupsController.updatePermissions);

export default router;
