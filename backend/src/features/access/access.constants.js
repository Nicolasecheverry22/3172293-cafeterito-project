// backend/src/features/access/access.constants.js
// Constantes de autorización compartidas (sin dependencias para evitar ciclos de import).

// Grupo cuyos miembros activos son administradores (además de los superusuarios).
export const ADMIN_GROUP = "Administrador";

export const MANAGE_PERMISSIONS = "manage_permissions";
export const CHANGE_SETTINGS = "change_settings";

// Permisos EXCLUSIVOS del grupo Administrador: no se asignan a otros grupos ni de forma
// directa a un usuario (ni siquiera a un administrador: ya los tiene por su grupo).
export const RESERVED_PERMISSIONS = [MANAGE_PERMISSIONS, CHANGE_SETTINGS];

export const RESERVED_PERMISSION_MESSAGE = "Este permiso es exclusivo del rol Administrador";
export const ADMIN_ONLY_MESSAGE = "Solo un administrador puede realizar esta acción";
