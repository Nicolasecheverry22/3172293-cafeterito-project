// backend/src/features/groups/groups.service.js

import { groupsRepository } from "./groups.repository.js";
import { normalizePermissionIds } from "../permissions/permissions.service.js";
import { accessService, ADMIN_GROUP } from "../access/access.service.js";
import { httpError } from "../../utils/httpError.js";

export const groupsService = {
  async getAll() {
    return await groupsRepository.getAll();
  },

  async getPermissionsByGroupId(groupId) {
    return await groupsRepository.getPermissionsByGroupId(groupId);
  },

  // auth: req.auth de quien edita (ya verificado como administrador por requireAdmin).
  // - El grupo Administrador solo lo edita un superusuario y SIEMPRE conserva los permisos
  //   reservados (manage_permissions, change_settings), aunque no vengan en la lista.
  // - Cualquier otro grupo no puede recibir permisos reservados (400).
  // - Quien edita no puede quitarse a sí mismo el rol de administrador (anti-bloqueo).
  async updatePermissions(groupId, permissionIds, auth, currentUserId) {
    let ids = normalizePermissionIds(permissionIds);
    if (!ids) throw httpError(400, "permissionIds debe ser un arreglo de ids numéricos");

    const group = await groupsRepository.getById(groupId);
    if (!group) throw httpError(404, "Grupo no encontrado");

    if (group.group_name === ADMIN_GROUP) {
      if (!auth?.isSuperuser) {
        throw httpError(403, "Solo un superusuario puede modificar los permisos del grupo Administrador");
      }
      ids = [...new Set([...ids, ...(await accessService.getReservedPermissionIds())])];
    } else {
      await accessService.assertNoReservedPermissions(ids);
    }

    return await groupsRepository.updatePermissions(groupId, ids, (client) =>
      accessService.assertKeepsOwnAccess(client, currentUserId, auth)
    );
  },
};
