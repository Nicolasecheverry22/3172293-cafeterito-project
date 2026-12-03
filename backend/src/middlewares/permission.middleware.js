// backend/src/middlewares/permission.middleware.js
// Autorización por permisos.
// - loadPermissions: va justo después de authenticateToken (app.js). Carga UNA vez por
//   petición req.auth = { isSuperuser, isAdmin, permissions: Set<codename> }.
// - requirePermission(code | [codes]): basta con tener uno de los permisos. No consulta la BD.
// - requireAdmin: solo administradores (superusuario o grupo activo "Administrador").
//   Permisos, roles y Ajustes NO dependen de un permiso asignable sino de ser administrador.
// - requireAdminOrPermission(codes): administrador o alguno de los permisos.

import { accessService, can, isAdmin } from "../features/access/access.service.js";
import { ADMIN_ONLY_MESSAGE } from "../features/access/access.constants.js";
import { httpError } from "../utils/httpError.js";

export const FORBIDDEN_MESSAGE = "No tienes permiso para realizar esta acción";

export const loadPermissions = async (req, res, next) => {
  req.auth = await accessService.getContext(req.user.id);
  next();
};

const missingContext = (name) => new Error(`${name} requiere loadPermissions antes`);

export const requirePermission = (codes) => (req, res, next) => {
  if (!req.auth) return next(missingContext("requirePermission"));
  if (!can(req.auth, codes)) return next(httpError(403, FORBIDDEN_MESSAGE));
  next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.auth) return next(missingContext("requireAdmin"));
  if (!isAdmin(req.auth)) return next(httpError(403, ADMIN_ONLY_MESSAGE));
  next();
};

export const requireAdminOrPermission = (codes) => (req, res, next) => {
  if (!req.auth) return next(missingContext("requireAdminOrPermission"));
  if (!isAdmin(req.auth) && !can(req.auth, codes)) return next(httpError(403, FORBIDDEN_MESSAGE));
  next();
};
