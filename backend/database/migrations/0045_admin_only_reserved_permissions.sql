-- 0045: manage_permissions y change_settings pasan a ser EXCLUSIVOS del grupo Administrador.
-- Idempotente: se puede ejecutar varias veces.
--
-- ATENCIÓN: esta migración QUITA el acceso a "Gestión de permisos" (y a modificar la
-- Configuración) a cualquier usuario que lo tuviera sin ser administrador, ya sea porque
-- se le asignó directamente (user_permissions) o porque su grupo lo tenía (p. ej. un
-- Cocinero con manage_permissions asignado a mano). Desde esta versión el backend protege
-- esas pantallas con requireAdmin (superusuario o grupo activo "Administrador"), y estas
-- asignaciones ya no se pueden volver a crear desde la interfaz (400).
--
-- Sin BEGIN/COMMIT: database/migrate.js ejecuta cada archivo en su propia transacción.
-- A mano: psql -1 -f 0045_admin_only_reserved_permissions.sql (una sola transacción).

-- 1. Fuera de cualquier grupo distinto de Administrador
DELETE FROM group_permissions gp
USING permissions p, groups g
WHERE gp.permission_id = p.permission_id
  AND gp.group_id = g.group_id
  AND p.permission_codename IN ('manage_permissions', 'change_settings')
  AND g.group_name <> 'Administrador';

-- 2. Fuera de las asignaciones directas a usuarios (incluidos los administradores:
--    ya los tienen por su grupo)
DELETE FROM user_permissions up
USING permissions p
WHERE up.permission_id = p.permission_id
  AND p.permission_codename IN ('manage_permissions', 'change_settings');

-- 3. El grupo Administrador siempre los tiene
INSERT INTO group_permissions (group_id, permission_id)
SELECT g.group_id, p.permission_id
FROM groups g
CROSS JOIN permissions p
WHERE g.group_name = 'Administrador'
  AND p.permission_codename IN ('manage_permissions', 'change_settings')
ON CONFLICT (group_id, permission_id) DO NOTHING;
