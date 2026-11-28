import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Input, Button, StatusSwitch, ImageThumb } from "@/shared";
import { SquarePen, UserRoundSearch, ArrowLeft, ShieldCheck } from "lucide-react";
import { getUserById } from "@/services/userApi";
import { getDocumentTypeLabel } from "@/services/selectService";
import usePermission from "@/shared/hooks/usePermission";
import { DataConsentStatus } from "@/shared/components/DataPolicyLink";

export default function UserView() {
  const { guard } = usePermission();
  const navigate = useNavigate();
  const { id } = useParams();

  const [user, setUser] = useState(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    getUserById(id)
      .then(setUser)
      .catch(() => setNotFound(true));
  }, [id]);

  if (notFound) {
    return (
      <div className="max-w-4xl mx-auto mt-6 p-4 sm:p-6 bg-surface-muted rounded-shape-xl shadow-elevation-1 border border-border-strong text-center">
        <UserRoundSearch className="w-12 h-12 text-error mx-auto mb-3" />
        <h1 className="text-main font-heading font-bold text-text-primary mb-2">
          Usuario no encontrado
        </h1>
        <p className="text-text-primary mb-5">
          El usuario solicitado no existe o fue removido.
        </p>
        <Button variant="secondary" onClick={() => navigate("/userList")}>
          <ArrowLeft className="w-4 h-4 mr-2" /> Volver a la lista
        </Button>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-[40vh] w-full flex items-center justify-center">
        <p className="text-text-primary">Cargando usuario...</p>
      </div>
    );
  }

  const userName = user.userName ?? "";
  const roles = user.groups?.length ? user.groups.join(", ") : "Sin rol asignado";
  const isStaff = Boolean(user.is_staff ?? user.isStaff);
  const isSuperuser = Boolean(user.is_superuser ?? user.isSuperuser);

  return (
    <div className="bg-surface/80 dark:bg-surface/90 backdrop-blur-md rounded-shape-xl p-4 border border-border-strong shadow-elevation-2">
      <div className="max-w-7xl w-full mx-auto mb-3 flex items-center gap-3">
        <UserRoundSearch className="w-6 h-6 text-text-primary" />
        <h1 className="text-main font-heading font-bold text-text-primary">
          Visualizar Usuario
        </h1>
      </div>

      <div className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-4 gap-5 items-start">
        <div className="flex flex-col gap-4">
          <div className="bg-surface-muted rounded-shape-xl p-4 shadow-elevation-1 border border-border-strong flex flex-col items-center gap-2.5 text-center">
            <p className="text-text-primary font-heading font-bold text-subtitle">
              Estado
            </p>
            <StatusSwitch size="lg" checked={Boolean(user.is_active)} disabled />
          </div>

          <div className="bg-surface-muted rounded-shape-xl p-4 shadow-elevation-1 border border-border-strong space-y-2.5">
            <div className="flex items-center gap-2 text-text-primary font-heading font-bold text-subtitle">
              <ShieldCheck className="w-5 h-5 shrink-0" />
              <span>Privilegios</span>
            </div>

            <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-shape-md bg-surface border border-border-strong text-small">
              <span className="text-text-primary font-medium">
                Administrador
              </span>
              <span className="text-text-primary font-bold">
                {isStaff ? "Sí" : "No"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-shape-md bg-surface border border-border-strong text-small">
              <span className="text-text-primary font-medium">
                Superusuario
              </span>
              <span className="text-text-primary font-bold">
                {isSuperuser ? "Sí" : "No"}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 bg-surface-muted rounded-shape-xl p-4 sm:p-5 shadow-elevation-1 border border-border-strong flex flex-col items-center gap-4">
          <ImageThumb
            src={user.userImage}
            alt={`Foto de ${userName || "usuario"}`}
            name={userName || "Usuario"}
            size="lg"
            round
            className="shadow-elevation-2"
          />

          <div className="bg-surface rounded-shape-lg p-4 shadow-elevation-1 w-full border border-border-strong grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Input
              label="Nombre Completo"
              name="nameInfo"
              type="text"
              value={userName}
              disabled
            />
            <Input
              label="Tipo de documento"
              name="documentTypeInfo"
              type="text"
              value={getDocumentTypeLabel(user.userDocumentTypes) || "N/A"}
              disabled
            />
            <Input
              label="Número de documento"
              name="documentNumberInfo"
              type="text"
              value={user.userDocument ?? "N/A"}
              disabled
            />
            <Input
              label="Teléfono"
              name="phoneInfo"
              type="text"
              value={user.userPhone ?? "N/A"}
              disabled
            />
            <Input
              label="Rol"
              name="roleInfo"
              type="text"
              value={roles}
              disabled
            />
            <Input
              label="Fecha de registro"
              name="createdAtInfo"
              type="text"
              value={
                user.createdAt
                  ? user.createdAt.split("-").reverse().join("/")
                  : "N/A"
              }
              disabled
            />
            <div className="md:col-span-2">
              <Input
                label="Correo Electrónico"
                name="emailInfo"
                type="email"
                value={user.userEmail ?? ""}
                disabled
              />
            </div>
            <div className="md:col-span-2">
              <DataConsentStatus
                consentAt={user.dataConsentAt}
                policyUrl={user.dataPolicyUrl}
              />
            </div>
          </div>
        </div>

        <div className="bg-surface-muted rounded-shape-xl p-4 shadow-elevation-1 border border-border-strong flex flex-col items-center gap-3 text-center">
          <p className="text-text-primary font-heading font-bold text-subtitle">
            Acciones
          </p>
          <Button
            variant="warm"
            type="button"
            size="md"
            className="w-full flex items-center justify-center gap-2"
            onClick={() => navigate(`/EditUser/${user.id}`)}
            {...guard("update_user", "editar usuarios")}
          >
            <SquarePen className="w-5 h-5" />
            Editar Perfil
          </Button>
        </div>
      </div>
    </div>
  );
}