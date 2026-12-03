import { userRepository } from "./user.repository.js";
import { normalizePermissionIds } from "../permissions/permissions.service.js";
import { httpError } from "../../utils/httpError.js";
import { accessService, isAdmin } from "../access/access.service.js";
import { authRepository } from "../auth/auth.repository.js";
import bcrypt from "bcrypt";

export const ALLOWED_ROLES = ["Mesero", "Cocinero", "Cajero", "Invitado"];

export const DATA_POLICY_URL =
  "https://normograma.sena.edu.co/compilacion/docs/acuerdo_sena_0013_2019.htm";

const ONLY_SUPERUSER_TARGET =
  "Solo un superusuario puede modificar a otro superusuario";
const ONLY_SUPERUSER_GRANT =
  "Solo un superusuario puede otorgar o revocar el privilegio de superusuario";
const CANNOT_REMOVE_STAFF =
  "No puedes quitar el estado de administrador (is_staff) a otro administrador";

// Reglas comunes al modificar a OTRO usuario: solo un superusuario toca a un superusuario.
async function loadTarget(id, auth) {
  const target = await userRepository.getById(id);
  if (target?.is_superuser && !auth?.isSuperuser) {
    throw httpError(403, ONLY_SUPERUSER_TARGET);
  }
  return target;
}

// Verifica que el actor tenga los permisos efectivos requeridos por los grupos/roles asignados.
// Si auth.permissions no está poblado, no bloquea por sí solo (el middleware/accessService manda).
async function assertActorHasRolePermissions(client, groupNames, auth) {
  if (auth?.isSuperuser) return;
  const actorPermissions = auth?.permissions;
  if (!Array.isArray(actorPermissions)) return;

  const { rows } = await client.query(
    `SELECT DISTINCT p.permission_codename
     FROM groups g
     JOIN group_permissions gp ON gp.group_id = g.group_id
     JOIN permissions p ON p.permission_id = gp.permission_id
     WHERE g.group_name = ANY($1::text[])
       AND g.is_active = TRUE`,
    [groupNames]
  );

  const missing = rows
    .map((r) => r.permission_codename)
    .filter((code) => !actorPermissions.includes(code));

  if (missing.length > 0) {
    throw httpError(
      403,
      "No puedes asignar un rol con permisos que tú no posees"
    );
  }
}

// Verificación dentro de la transacción: el que edita no se queda sin acceso
// y el sistema conserva al menos un superusuario activo.
const antiLockout = (currentUserId, targetId, auth) => async (client) => {
  if (currentUserId === targetId) {
    await accessService.assertKeepsOwnAccess(client, currentUserId, auth);
  }
  await accessService.assertActiveSuperuserRemains(client);
};

function resolveSingleRole(data) {
  const rawRole =
    data.role ??
    (Array.isArray(data.groupNames) && data.groupNames.length === 1
      ? data.groupNames[0]
      : "");

  if (!ALLOWED_ROLES.includes(rawRole)) {
    throw httpError(
      400,
      `Rol inválido o faltante. Debe ser uno de: ${ALLOWED_ROLES.join(", ")}`
    );
  }
  return rawRole;
}

export const userService = {
  async createUser(data, auth) {
    const selectedRole = resolveSingleRole(data);
    const wantsSuperuser = Boolean(data.isSuperUser ?? data.is_superuser);
    const wantsStaff = Boolean(data.isStaff ?? data.is_staff) || wantsSuperuser;

    if (wantsSuperuser && !auth?.isSuperuser) {
      throw httpError(403, ONLY_SUPERUSER_GRANT);
    }

    if (wantsStaff && !isAdmin(auth)) {
      throw httpError(403, "No tienes permiso para asignar estado de administrador");
    }

    const groupNames = [selectedRole];

    const userData = {
      userName: data.userName,
      userEmail: data.userEmail,
      userPersonalEmail: data.userPersonalEmail ?? null,
      userPhone: data.userPhone,
      userDocumentTypes: data.userDocumentTypes,
      userDocumentNumber: data.userDocumentNumber,
      userAddress: data.userAddress ?? null,
      userPassword: await bcrypt.hash(data.userPassword, 10),
      userImage: data.userImage ?? null,
      userImageThumb: data.userImageThumb ?? null,
      isStaff: wantsStaff,
      isActive: true,
      isSuperuser: wantsSuperuser,
      dataPolicyUrl: DATA_POLICY_URL,
    };

    return await userRepository.createWithGroups(userData, groupNames);
  },

  async updateUser(id, data, auth, currentUserId) {
    const target = await loadTarget(id, auth);
    if (!target) return undefined;

    if (id === currentUserId && data.isActive === false) {
      throw httpError(400, "No puede desactivar su propia cuenta");
    }

    const selectedRole = resolveSingleRole(data);
    const groupNames = [selectedRole];

    const targetGroups = Array.isArray(target.groups) ? target.groups : [];
    const sameGroups =
      targetGroups.length === groupNames.length &&
      groupNames.every((name) => targetGroups.includes(name));

    if (!sameGroups && !isAdmin(auth)) {
      throw httpError(403, "No tienes permiso para cambiar el rol de un usuario");
    }

    const nextSuperuser =
      data.isSuperUser !== undefined || data.is_superuser !== undefined
        ? Boolean(data.isSuperUser ?? data.is_superuser)
        : Boolean(target.is_superuser);

    if (nextSuperuser !== Boolean(target.is_superuser) && !auth?.isSuperuser) {
      throw httpError(403, ONLY_SUPERUSER_GRANT);
    }

    const rawNextStaff =
      data.isStaff !== undefined || data.is_staff !== undefined
        ? Boolean(data.isStaff ?? data.is_staff)
        : Boolean(target.is_staff);

    // Si es superusuario, mantiene is_staff en true por coherencia
    const nextStaff = nextSuperuser ? true : rawNextStaff;

    // Un administrador (no superusuario) no puede quitar is_staff a otro usuario que ya lo tiene
    if (Boolean(target.is_staff) && !nextStaff && !auth?.isSuperuser) {
      throw httpError(403, CANNOT_REMOVE_STAFF);
    }

    if (
      nextStaff !== Boolean(target.is_staff) &&
      !isAdmin(auth)
    ) {
      throw httpError(
        403,
        "No tienes permiso para modificar el estado de administrador"
      );
    }

    const userData = {
      userName: data.userName,
      userEmail: data.userEmail,
      userPersonalEmail: data.userPersonalEmail ?? null,
      userPhone: data.userPhone,
      userDocumentTypes: data.userDocumentTypes,
      userDocumentNumber: data.userDocumentNumber,
      userAddress: data.userAddress ?? null,
      userImage: data.userImage ?? null,
      userImageThumb: data.userImageThumb ?? null,
      removeImage: Boolean(data.removeImage),
      isActive: data.isActive,
      isStaff: nextStaff,
      isSuperuser: nextSuperuser,
    };

    return await userRepository.updateWithGroups(
      id,
      userData,
      groupNames,
      async (client) => {
        if (!sameGroups) {
          await assertActorHasRolePermissions(client, groupNames, auth);
        }
        await antiLockout(currentUserId, id, auth)(client);
      }
    );
  },

  async list(query) {
    return await userRepository.list(query);
  },

  async getById(id) {
    return await userRepository.getById(id);
  },

  async setStatus(id, isActive, currentUserId, auth) {
    if (!isActive && id === currentUserId) {
      throw httpError(400, "No puede desactivar su propia cuenta");
    }
    const target = await loadTarget(id, auth);
    if (!target) return undefined;
    return await userRepository.setStatus(
      id,
      isActive,
      antiLockout(currentUserId, id, auth)
    );
  },

  async getPermissions(userId) {
    const user = await userRepository.getById(userId);
    if (!user) throw httpError(404, "Usuario no encontrado");
    return await userRepository.getPermissionsByUserId(userId);
  },

  async getMe(userId) {
    const user = await userRepository.getById(userId);
    if (!user) throw httpError(404, "Usuario no encontrado");
    return { ...user, ...(await accessService.getSessionAccess(userId)) };
  },

  async updateMe(userId, data) {
    const current = await userRepository.getById(userId);
    if (!current) throw httpError(404, "Usuario no encontrado");
    if (
      data.userPersonalEmail &&
      data.userPersonalEmail === current.userEmail.toLowerCase()
    ) {
      throw httpError(
        400,
        "El correo personal debe ser distinto del correo empresarial"
      );
    }
    return await userRepository.updateProfile(userId, data);
  },

  async changeMyPassword(userId, { currentPassword, newPassword }) {
    const hash = await userRepository.getPasswordHash(userId);
    if (!hash || !(await bcrypt.compare(currentPassword, hash))) {
      throw httpError(400, "La contraseña actual no es correcta");
    }
    if (await bcrypt.compare(newPassword, hash)) {
      throw httpError(
        400,
        "La nueva contraseña debe ser distinta de la actual"
      );
    }
    await authRepository.withTransaction(async (client) => {
      await authRepository.updatePassword(
        userId,
        await bcrypt.hash(newPassword, 10),
        client
      );
      await authRepository.resetLoginState(userId, client);
    });
  },

  async getReportData(documentNumber) {
    return await userRepository.getByDocument(documentNumber);
  },

  async updatePermissions(userId, permissionIds, auth, currentUserId) {
    const ids = normalizePermissionIds(permissionIds);
    if (!ids) {
      throw httpError(
        400,
        "permissionIds debe ser un arreglo de ids numéricos"
      );
    }

    const user = await loadTarget(userId, auth);
    if (!user) throw httpError(404, "Usuario no encontrado");

    // manage_permissions y change_settings no se asignan directamente a nadie: son del
    // grupo Administrador (un administrador ya los tiene por su grupo).
    await accessService.assertNoReservedPermissions(ids);

    if (!auth?.isSuperuser && Array.isArray(auth?.permissions)) {
      const { rows } = await userRepository.getPermissionsByUserId(userId);
      const allowedSet = new Set(auth.permissions);
      const requestedCodenames = rows
        .filter((r) => ids.includes(r.permission_id))
        .map((r) => r.permission_codename);
      if (requestedCodenames.some((code) => !allowedSet.has(code))) {
        throw httpError(
          403,
          "No puedes otorgar permisos que tú no posees"
        );
      }
    }

    return await userRepository.updatePermissions(
      userId,
      ids,
      antiLockout(currentUserId, userId, auth)
    );
  },
};