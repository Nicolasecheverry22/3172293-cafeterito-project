import { useState, useMemo, useEffect, useCallback } from "react";
import { DataTable, Button } from "@/shared";
import usePermission from "@/shared/hooks/usePermission";
import { getUserColumns } from "../table/UserColumns";
import { getUsers } from "@/services/userApi";
import { Link } from "react-router-dom";
import ReportConfigModal from "../reports/components/ReportConfigModal";

export default function UserListPage() {
  const { guard } = usePermission();
  const [isModalOpen, setIsModalOpen] = useState(false);

  const [sortConfig, setSortConfig] = useState({ key: "id", direction: "asc" });

  const [users, setUsers] = useState([]);
  const [loadError, setLoadError] = useState(null);

  // El error se limpia al recibir la respuesta (no de forma síncrona dentro del efecto)
  const loadUsers = useCallback(() => {
    getUsers()
      .then((data) => {
        setLoadError(null);
        setUsers(
          (Array.isArray(data) ? data : []).map((u) => {
            const isStaff = Boolean(u.is_staff ?? u.isStaff);
            const isSuperuser = Boolean(u.is_superuser ?? u.isSuperuser);
            return {
              ...u,
              isStaff,
              isSuperUser: isSuperuser,
              is_staff: isStaff,
              is_superuser: isSuperuser,
              userRole: u.groups?.length ? u.groups.join(", ") : "Sin rol",
            };
          })
        );
      })
      .catch((err) => setLoadError(err?.message || "Error al cargar usuarios"));
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const { key, direction } = sortConfig;

      if (key === "id") {
        return direction === "asc"
          ? Number(a.id) - Number(b.id)
          : Number(b.id) - Number(a.id);
      }

      if (key === "userName") {
        const nameA = String(a.userName ?? "");
        const nameB = String(b.userName ?? "");
        return direction === "asc"
          ? nameA.localeCompare(nameB, "es", { sensitivity: "base" })
          : nameB.localeCompare(nameA, "es", { sensitivity: "base" });
      }

      return 0;
    });
  }, [users, sortConfig]);

  const columns = useMemo(
    () => getUserColumns(sortConfig, handleSort, loadUsers),
    [sortConfig, loadUsers]
  );

  return (
    <div className="w-full">
      <div className="bg-surface/80 dark:bg-surface/90 backdrop-blur-md rounded-shape-xl p-4 sm:p-5 border border-border-strong shadow-elevation-3">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-4">
          <h1 className="text-main font-bold font-heading text-text-primary">
            Listado de Usuarios
          </h1>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto *:w-full sm:*:w-auto">
            <Button
              size="md"
              variant="warm"
              onClick={() => setIsModalOpen(true)}
              {...guard("report_user", "generar reportes de usuarios")}
            >
              Reportar usuarios
            </Button>

            <Button
              as={Link}
              to="/userCreate"
              size="lg"
              variant="primary"
              {...guard("create_user", "crear usuarios")}
            >
              Crear usuario
            </Button>
          </div>
        </div>

        {loadError && (
          <p className="text-error text-small font-medium mb-4" role="alert">
            No se pudieron cargar los usuarios desde el servidor: {loadError}
          </p>
        )}

        <div className="min-w-0">
          <DataTable data={sortedUsers} columns={columns} />
        </div>

        <ReportConfigModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
        />
      </div>
    </div>
  );
}