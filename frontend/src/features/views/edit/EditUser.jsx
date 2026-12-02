import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Input, Button, StatusSwitch, Select, FileInput, Checkbox } from "@/shared";
import { Pencil } from "lucide-react";
import { getDocumentTypes } from "@/services/selectService";
import { getUserById, updateUser } from "@/services/userApi";
import { getSessionUser, updateSessionUser } from "@/services/apiClient";
import {
  buildImagePayload,
  IMAGE_ACCEPT,
  IMAGE_HINT,
  validateImageFile,
} from "@/shared/utils/image";
import usePermission from "@/shared/hooks/usePermission";
import { createEditUserSchema, USER_ROLES } from "../../users/schemas/editUserSchema";
import {
  showSystemErrorAlert,
  showSuccessAlert,
  showCreateErrorAlert,
} from "@/shared/services/alertService";
import { confirmDiscardChanges, isFormDirty } from "@/shared/services/confirmAction";

const ROLE_OPTIONS = USER_ROLES.map((role) => ({ value: role, label: role }));

const DB_GROUP_TO_ROLE = {
  Mesero: "Mesero",
  Cocinero: "Cocinero",
  Caja: "Cajero",
  Cajero: "Cajero",
  Invitado: "Invitado",
};

const resolveInitialRole = (groups = []) => {
  if (!Array.isArray(groups)) return "";
  for (const group of groups) {
    if (USER_ROLES.includes(group)) return group;
    if (DB_GROUP_TO_ROLE[group]) return DB_GROUP_TO_ROLE[group];
  }
  return "";
};

const toFormData = (user) => ({
  userImage: [],
  userDocumentTypes: user.userDocumentTypes ?? "",
  userDocumentNumber: user.userDocument ?? "",
  userName: user.userName ?? "",
  userPhone: user.userPhone ?? "",
  userEmail: user.userEmail ?? "",
  role: resolveInitialRole(user.groups),
  isStaff: Boolean(user.is_staff ?? user.isStaff),
  isSuperUser: Boolean(user.is_superuser ?? user.isSuperuser),
  isActive: Boolean(user.is_active),
});

export default function EditUser() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [documentTypes, setDocumentTypes] = useState([]);
  const [formData, setFormData] = useState(null);
  const [initialForm, setInitialForm] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);

  const { isSuperuser, isAdmin, isStaff: callerIsStaff } = usePermission();
  // Cambiar rol o is_staff es de administración (el backend lo verifica con isAdmin)
  const canChangeRole = isAdmin;

  const targetWasStaff = Boolean(initialForm?.isStaff);
  const targetWasSuperuser = Boolean(initialForm?.isSuperUser);

  const canToggleSuperuser =
    Boolean(isSuperuser) && !(targetWasSuperuser && !isSuperuser);

  const canToggleStaff =
    Boolean(isSuperuser) ||
    ((Boolean(callerIsStaff) || isAdmin) &&
      !targetWasStaff &&
      !targetWasSuperuser);

  useEffect(() => {
    getDocumentTypes().then(setDocumentTypes);
  }, []);

  useEffect(() => {
    let active = true;
    getUserById(id)
      .then((user) => {
        if (!active) return;
        const mapped = toFormData(user);
        setFormData(mapped);
        setInitialForm(mapped);
        setCurrentImage(user.userImage ?? null);
        setImageRemoved(false);
      })
      .catch(() => {
        if (!active) return;
        showSystemErrorAlert({
          text: "El usuario que intentas editar no existe.",
        }).then(() => navigate("/userList", { replace: true }));
      });
    return () => {
      active = false;
    };
  }, [id, navigate]);

  if (!formData) {
    return (
      <div className="min-h-[40vh] w-full flex items-center justify-center">
        <p className="text-text-primary">Cargando usuario...</p>
      </div>
    );
  }

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;

    setFormData((prev) => {
      if (type === "checkbox") {
        if (name === "isSuperUser" && !canToggleSuperuser) return prev;
        if (name === "isStaff" && !canToggleStaff) return prev;

        const next = { ...prev, [name]: checked };
        if (name === "isSuperUser" && checked) {
          next.isStaff = true;
        }
        return next;
      }

      return { ...prev, [name]: value };
    });

    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    const schema = createEditUserSchema({
      actorIsSuperuser: Boolean(isSuperuser),
      targetWasStaff,
      targetWasSuperuser,
    });
    const result = schema.safeParse(formData);

    if (!result.success) {
      const fieldErrors = {};
      result.error.issues.forEach((issue) => {
        const key = issue.path[0];
        if (key && !fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      });
      setErrors(fieldErrors);

      await showCreateErrorAlert({
        title: "Campos inválidos",
        text: "Por favor revisa los campos señalados en el formulario antes de guardar.",
      });
      return;
    }

    setErrors({});
    setIsSaving(true);

    try {
      const { userImage, role, isStaff, isSuperUser, ...fields } = result.data;
      const imageFields = await buildImagePayload("userImage", userImage, {
        removed: imageRemoved,
      });

      const finalSuperuser = Boolean(isSuperUser) && Boolean(isSuperuser);
      const finalStaff = finalSuperuser
        ? true
        : targetWasStaff && !isSuperuser
        ? true
        : Boolean(isStaff);

      await updateUser(id, {
        ...fields,
        ...imageFields,
        role,
        userRole: role,
        groupNames: [role],
        isStaff: finalStaff,
        isSuperUser: finalSuperuser,
        is_staff: finalStaff,
        is_superuser: finalSuperuser,
      });

      if (String(getSessionUser()?.id) === String(id)) {
        updateSessionUser({
          name: fields.userName,
          ...(imageFields.userImageThumb && {
            imageThumb: imageFields.userImageThumb,
          }),
          ...(imageFields.removeImage && { imageThumb: null }),
        });
      }

      await showSuccessAlert({
        title: "¡Usuario actualizado!",
        text: "Los cambios fueron guardados correctamente.",
      });

      navigate("/userList");
    } catch (error) {
      console.error("Error al actualizar el usuario:", error);
      await showSystemErrorAlert({
        text: error?.message || "Los cambios no pudieron guardarse.",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = async () => {
    const canLeave = await confirmDiscardChanges({
      isDirty: isFormDirty(formData, initialForm) || imageRemoved,
      title: "¿Descartar los cambios?",
      text: "Los cambios que hiciste en el usuario no se guardarán.",
    });
    if (canLeave) navigate("/userList");
  };

  return (
    <div className="bg-surface/80 dark:bg-surface/90 backdrop-blur-md rounded-shape-xl p-4 border border-border-strong shadow-elevation-2">
      <div className="max-w-7xl w-full mx-auto mb-3 flex items-center gap-3">
        <Pencil className="w-6 h-6 text-text-primary" />
        <h1 className="text-main font-heading font-bold text-text-primary">
          Editar Usuario
        </h1>
      </div>

      <form
        onSubmit={handleSave}
        className="max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-4 gap-5 items-start"
      >
        <div className="flex flex-col gap-4">
          <div className="bg-surface-muted rounded-shape-xl p-4 shadow-elevation-1 border border-border-strong flex flex-col items-center gap-2.5 text-center">
            <p className="text-text-primary font-heading font-bold text-subtitle">
              Estado
            </p>
            <StatusSwitch
              size="lg"
              checked={Boolean(formData.isActive)}
              onChange={(checked) =>
                setFormData((prev) => ({ ...prev, isActive: checked }))
              }
            />
          </div>

          <div className="bg-surface-muted border border-border-strong p-4 rounded-shape-lg text-text-primary space-y-3">
            <h3 className="font-heading text-subtitle text-text-primary">
              Rol y Privilegios
            </h3>

            <Select
              label="Rol del usuario"
              name="role"
              value={formData.role}
              options={ROLE_OPTIONS}
              placeholder="Seleccione un rol"
              onChange={handleChange}
              disabled={!canChangeRole}
              error={errors.role}
              required
            />

            <div className="space-y-2 pt-2 border-t border-border-strong">
              <Checkbox
                id="edit-isStaff"
                name="isStaff"
                label="Administrador"
                checked={Boolean(formData.isStaff)}
                onChange={handleChange}
                disabled={!canToggleStaff}
              />
              {errors.isStaff && (
                <span className="text-error text-small block" role="alert">
                  {errors.isStaff}
                </span>
              )}

              <Checkbox
                id="edit-isSuperUser"
                name="isSuperUser"
                label="Superusuario"
                checked={Boolean(formData.isSuperUser)}
                onChange={handleChange}
                disabled={!canToggleSuperuser}
              />
              {errors.isSuperUser && (
                <span className="text-error text-small block" role="alert">
                  {errors.isSuperUser}
                </span>
              )}
            </div>

            {!canChangeRole && (
              <p className="text-small text-text-primary">
                No tienes permiso para cambiar el rol de un usuario.
              </p>
            )}
          </div>
        </div>

        <div className="lg:col-span-3 bg-surface-muted rounded-shape-xl p-4 sm:p-5 shadow-elevation-1 border border-border-strong flex flex-col gap-4">
          <div className="w-full flex flex-col items-center">
            <span className="font-label text-text-primary text-small block mb-1">
              Foto de perfil
            </span>
            <FileInput
              value={formData.userImage}
              onChange={(files) => {
                setFormData((prev) => ({ ...prev, userImage: files }));
                if (errors.userImage)
                  setErrors((prev) => ({ ...prev, userImage: undefined }));
              }}
              existingUrl={imageRemoved ? null : currentImage}
              onRemoveExisting={() => setImageRemoved(true)}
              multiple={false}
              accept={IMAGE_ACCEPT}
              validateFile={validateImageFile}
              hint={IMAGE_HINT}
              label="Subir foto"
              error={errors.userImage}
            />
          </div>

          <div className="bg-surface rounded-shape-lg p-4 shadow-elevation-1 border border-border-strong grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <Select
              label="Tipo de Documento"
              name="userDocumentTypes"
              value={formData.userDocumentTypes}
              onChange={handleChange}
              options={documentTypes}
              error={errors.userDocumentTypes}
            />
            <Input
              label="Número de documento"
              name="userDocumentNumber"
              type="text"
              value={formData.userDocumentNumber}
              onChange={handleChange}
              error={errors.userDocumentNumber}
            />
            <Input
              label="Nombre Completo"
              name="userName"
              type="text"
              value={formData.userName}
              onChange={handleChange}
              error={errors.userName}
            />
            <Input
              label="Teléfono"
              name="userPhone"
              type="text"
              value={formData.userPhone}
              onChange={handleChange}
              error={errors.userPhone}
            />
            <div className="md:col-span-2">
              <Input
                label="Correo Electrónico"
                name="userEmail"
                type="email"
                value={formData.userEmail}
                onChange={handleChange}
                error={errors.userEmail}
              />
            </div>
          </div>

          <div className="flex gap-3 items-center justify-end border-t border-border-strong pt-3 max-sm:flex-col-reverse max-sm:items-stretch max-sm:*:w-full">
            <Button
              variant="secondary"
              size="md"
              type="button"
              onClick={handleCancel}
            >
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="md"
              type="submit"
              disabled={isSaving}
            >
              {isSaving ? "Guardando..." : "Guardar Cambios"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}