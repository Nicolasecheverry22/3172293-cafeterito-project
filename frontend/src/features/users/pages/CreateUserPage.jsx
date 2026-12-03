import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import UserForm from "../components/UserForm";
import { getDocumentTypes } from "@/services/selectService";
import { createUser } from "@/services/userApi";
import { buildImagePayload } from "@/shared/utils/image";
import usePermission from "@/shared/hooks/usePermission";
import {
  showSuccessAlert,
  showCreateErrorAlert,
  showSystemErrorAlert,
} from "@/shared/services/alertService";
import { confirmDiscardChanges } from "@/shared/services/confirmAction";

const ROLE_TO_GROUP_NAME = {
  Mesero: "Mesero",
  Cocinero: "Cocinero",
  Cajero: "Caja",
  Invitado: "Invitado",
};

export default function CreateUserPage() {
  const navigate = useNavigate();
  const { isSuperuser } = usePermission();
  const [documentTypes, setDocumentTypes] = useState([]);

  useEffect(() => {
    getDocumentTypes().then(setDocumentTypes);
  }, []);

  const handleCreateUser = async (validatedData) => {
    if (!validatedData || Object.keys(validatedData).length === 0) {
      await showCreateErrorAlert({
        entity: "usuario",
        text: "Por favor completa todos los campos requeridos antes de registrar el usuario.",
      });
      return;
    }

    try {
      const imageFields = await buildImagePayload(
        "userImage",
        validatedData.userImage
      );

      const finalSuperuser =
        Boolean(validatedData.isSuperUser) && Boolean(isSuperuser);
      const finalStaff = finalSuperuser
        ? true
        : Boolean(validatedData.isStaff);

      const resolvedGroupName =
        ROLE_TO_GROUP_NAME[validatedData.role] ?? validatedData.role;

      const payload = {
        userName: validatedData.userName,
        userEmail: validatedData.userEmail,
        userPhone: validatedData.userPhone,
        userDocumentTypes: validatedData.userDocumentTypes,
        userDocumentNumber: validatedData.userDocumentNumber,
        userPassword: validatedData.userPassword,
        userAddress: validatedData.address || null,
        ...imageFields,
        role: validatedData.role,
        userRole: validatedData.role,
        groupNames: [resolvedGroupName],
        isStaff: finalStaff,
        isSuperUser: finalSuperuser,
        is_staff: finalStaff,
        is_superuser: finalSuperuser,
        isActive: Boolean(validatedData.isActive),
        is_active: Boolean(validatedData.isActive),
        dataConsent: true,
      };

      await createUser(payload);

      await showSuccessAlert({
        title: "¡Usuario creado!",
        text: "El usuario fue registrado correctamente en la base de datos.",
      });

      navigate(-1);
    } catch (error) {
      console.error("Error al crear el usuario:", error);
      await showSystemErrorAlert({
        text:
          error?.message ||
          "Ocurrió un error inesperado al intentar registrar el usuario.",
      });
    }
  };

  const handleCancel = async (isDirty) => {
    const canLeave = await confirmDiscardChanges({
      isDirty,
      title: "¿Salir sin registrar el usuario?",
      text: "Los datos ingresados no se guardarán.",
      confirmButtonText: "Sí, salir",
      cancelButtonText: "Seguir registrando",
    });
    if (canLeave) navigate(-1);
  };

  return (
    <div className="bg-surface/80 dark:bg-surface/90 backdrop-blur-md rounded-shape-xl p-3 sm:p-4 border border-border-strong shadow-elevation-2">
      <div className="w-full max-w-6xl mx-auto">
        <div className="flex items-center gap-2.5 mb-3">
          <UserPlus className="w-6 h-6 text-text-primary" />
          <h1 className="text-main font-heading font-bold text-text-primary">
            Registrar usuario
          </h1>
        </div>

        <div className="bg-surface rounded-shape-xl p-4 shadow-elevation-1 border border-border-strong">
          <UserForm
            mode="create"
            documentTypes={documentTypes}
            onSubmit={handleCreateUser}
            onCancel={handleCancel}
          />
        </div>
      </div>
    </div>
  );
}