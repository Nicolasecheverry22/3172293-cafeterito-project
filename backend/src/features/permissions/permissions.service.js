// backend/src/features/permissions/permissions.service.js

import { permissionsRepository } from "./permissions.repository.js";
import { RESERVED_PERMISSIONS } from "../access/access.constants.js";

// Valida y limpia una lista de ids de permisos que llega en el body.
// Retorna null si el formato es inválido; un arreglo (posiblemente vacío) si es válido.
// La reutilizan groups.service y user.service al asignar permisos.
export const normalizePermissionIds = (permissionIds) => {
  if (!Array.isArray(permissionIds)) return null;

  const ids = permissionIds.map(Number);
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) return null;

  return [...new Set(ids)];
};

export const permissionsService = {
  // reserved: exclusivo del grupo Administrador (la interfaz no lo ofrece como asignable)
  async getAll() {
    const permissions = await permissionsRepository.getAll();
    return permissions.map((permission) => ({
      ...permission,
      reserved: RESERVED_PERMISSIONS.includes(permission.permission_codename),
    }));
  },
};
