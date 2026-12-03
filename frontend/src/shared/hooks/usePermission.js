import { useEffect, useState } from "react";
import { getSessionUser, SESSION_EVENT } from "@/services/apiClient";

export function useSessionUser() {
  const [user, setUser] = useState(getSessionUser);
  useEffect(() => {
    const sync = () => setUser(getSessionUser());
    window.addEventListener(SESSION_EVENT, sync);
    return () => window.removeEventListener(SESSION_EVENT, sync);
  }, []);
  return user;
}

export default function usePermission() {
  const user = useSessionUser();
  const isSuperuser = Boolean(user?.isSuperuser ?? user?.is_superuser);
  const isStaff = Boolean(user?.isStaff ?? user?.is_staff);
  // Administrador: superusuario o grupo activo "Administrador" (lo calcula el backend en
  // login/refresh). Solo para la interfaz: el backend lo vuelve a verificar (requireAdmin).
  const isAdmin = isSuperuser || Boolean(user?.isAdmin);
  const granted = user?.permissions ?? [];

  const canAny = (codes) =>
    isSuperuser || [].concat(codes).some((code) => granted.includes(code));
  const can = canAny;
  const guard = (codes, action) =>
    canAny(codes)
      ? {}
      : {
          disabled: true,
          "aria-disabled": true,
          title: `No tienes permiso para ${action}`,
        };

  return { user, isSuperuser, isAdmin, isStaff, can, canAny, guard };
}