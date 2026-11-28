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

  return { user, isSuperuser, isStaff, can, canAny, guard };
}