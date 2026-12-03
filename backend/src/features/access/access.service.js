// backend/src/features/access/access.service.js
// Regla de autorización: superusuario → permisos directos → permisos por grupo (activos).
// Administrador (isAdmin): superusuario o miembro activo del grupo "Administrador".

import { accessRepository } from "./access.repository.js";
import { httpError } from "../../utils/httpError.js";
import { RESERVED_PERMISSION_MESSAGE } from "./access.constants.js";

export {
  ADMIN_GROUP, MANAGE_PERMISSIONS, CHANGE_SETTINGS, RESERVED_PERMISSIONS,
} from "./access.constants.js";

// ¿El contexto (req.auth) tiene al menos uno de los permisos? El superusuario siempre puede.
export const can = (auth, codes) =>
  Boolean(auth?.isSuperuser) || [].concat(codes).some((code) => auth?.permissions?.has(code));

// ¿El contexto (req.auth) es de un administrador? (superusuario o grupo activo Administrador)
export const isAdmin = (auth) => Boolean(auth?.isSuperuser || auth?.isAdmin);

export const accessService = {
  async hasPermission(userId, permissionCode) {
    const auth = await this.getContext(userId);
    return can(auth, permissionCode);
  },

  // Administrador: usuario activo superusuario o miembro del grupo activo "Administrador"
  async isAdministrator(userId, db) {
    return await accessRepository.isAdministrator(userId, db);
  },

  // { isSuperuser, isAdmin, permissions: Set } — lo usa loadPermissions una vez por petición
  async getContext(userId, db) {
    const { isSuperuser, isAdmin, permissions } = await accessRepository.getAuthContext(userId, db);
    return { isSuperuser, isAdmin, permissions: new Set(permissions) };
  },

  // Para la sesión del frontend (login / refresh / perfil): codenames efectivos.
  // Al superusuario se le envía el catálogo completo. Es SOLO para la interfaz.
  async getSessionAccess(userId) {
    const { isSuperuser, isAdmin, permissions } = await accessRepository.getAuthContext(userId);
    return {
      isSuperuser,
      isAdmin,
      permissions: isSuperuser ? await accessRepository.getAllCodenames() : permissions,
    };
  },

  // manage_permissions y change_settings solo los tiene el grupo Administrador:
  // 400 si se intentan asignar a otro grupo o directamente a un usuario.
  async assertNoReservedPermissions(permissionIds) {
    if ((await accessRepository.findReservedIds(permissionIds)).length > 0) {
      throw httpError(400, RESERVED_PERMISSION_MESSAGE);
    }
  },

  async getReservedPermissionIds() {
    return await accessRepository.getReservedIds();
  },

  // ── Reglas anti-bloqueo (se llaman DENTRO de la transacción del cambio) ──
  // `before` es el req.auth del usuario que hace el cambio (antes de aplicarlo).
  async assertKeepsOwnAccess(client, userId, before) {
    const after = await this.getContext(userId, client);
    if (before.isSuperuser && !after.isSuperuser) {
      throw httpError(409, "No puedes quitarte a ti mismo el rol de Administrador");
    }
    if (isAdmin(before) && !isAdmin(after)) {
      throw httpError(409, "No puedes quitarte a ti mismo el rol de Administrador");
    }
  },

  async assertActiveSuperuserRemains(client) {
    if ((await accessRepository.countActiveSuperusers(client)) < 1) {
      throw httpError(409, "El sistema debe conservar al menos un superusuario activo");
    }
  },
};
