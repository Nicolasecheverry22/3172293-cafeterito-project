import { useState } from "react";
import {
  Input,
  Select,
  Checkbox,
  Button,
  FileInput,
  StatusSwitch,
} from "@/shared";
import { createUserSchema, USER_ROLES } from "../schemas/userSchema";
import { showCreateErrorAlert } from "@/shared/services/alertService";
import usePermission from "@/shared/hooks/usePermission";
import { IMAGE_ACCEPT, IMAGE_HINT, validateImageFile } from "@/shared/utils/image";
import { isFormDirty } from "@/shared/services/confirmAction";
import DataPolicyLink from "@/shared/components/DataPolicyLink";

const ROLE_OPTIONS = USER_ROLES.map((role) => ({ value: role, label: role }));

const ROLE_TO_GROUP_NAME = {
  Mesero: "Mesero",
  Cocinero: "Cocinero",
  Cajero: "Caja",
  Invitado: "Invitado",
};

const DATA_CONSENT_ERROR =
  "Debes aceptar la política de tratamiento de datos para continuar";

const DEFAULT_FORM_DATA = {
  userName: "",
  userEmail: "",
  confirmEmail: "",
  userPhone: "",
  address: "",
  userDocumentTypes: "",
  userDocumentNumber: "",
  userPassword: "",
  userImage: [],
  isActive: true,
  isStaff: false,
  isSuperUser: false,
  role: "",
  startDate: "",
  endDate: "",
  dataConsent: false,
};

export default function UserForm({
  mode = "create",
  initialData = null,
  currentUserId = null,
  documentTypes = [],
  onSubmit,
  onCancel,
}) {
  const { isSuperuser, isStaff: callerIsStaff } = usePermission();
  const [formData, setFormData] = useState(initialData ?? DEFAULT_FORM_DATA);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const targetWasStaff = Boolean(initialData?.isStaff ?? initialData?.is_staff);
  const targetWasSuperuser = Boolean(
    initialData?.isSuperUser ?? initialData?.is_superuser
  );

  const canToggleSuperuser =
    Boolean(isSuperuser) && !(mode === "edit" && targetWasSuperuser && !isSuperuser);

  const canToggleStaff =
    Boolean(isSuperuser) ||
    (Boolean(callerIsStaff) &&
      !(mode === "edit" && (targetWasStaff || targetWasSuperuser)));

  const hasElevatedPrivileges = Boolean(formData.isStaff || formData.isSuperUser);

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

    setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (formData.userEmail.trim() !== formData.confirmEmail.trim()) {
      setErrors((prev) => ({
        ...prev,
        confirmEmail: "Los correos electrónicos no coinciden",
      }));
      await showCreateErrorAlert({
        entity: "usuario",
        text: "Los correos electrónicos no coinciden.",
      });
      return;
    }

    const schema = createUserSchema({
      currentUserId,
      actorIsSuperuser: Boolean(isSuperuser),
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
        entity: "usuario",
        text: "Por favor completa todos los campos requeridos antes de guardar.",
      });
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      const valid = result.data;
      const effectiveSuperuser =
        Boolean(valid.isSuperUser) && Boolean(isSuperuser);
      const effectiveStaff = effectiveSuperuser
        ? true
        : Boolean(valid.isStaff);
      const resolvedGroupName =
        ROLE_TO_GROUP_NAME[valid.role] ?? valid.role;

      const finalPayload = {
        ...valid,
        role: valid.role,
        userRole: valid.role,
        groupNames: [resolvedGroupName],
        isStaff: effectiveStaff,
        isSuperUser: effectiveSuperuser,
        is_staff: effectiveStaff,
        is_superuser: effectiveSuperuser,
        userDocument: valid.userDocumentNumber,
        is_active: Boolean(valid.isActive),
        userAddress: valid.address ?? "",
        user_address: valid.address ?? "",
      };

      await onSubmit(finalPayload);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-stretch"
    >
      <div className="space-y-2.5">
        <Select
          label="Tipo de documento"
          name="userDocumentTypes"
          value={formData.userDocumentTypes}
          options={documentTypes}
          onChange={handleChange}
          error={errors.userDocumentTypes}
        />

        <Input
          label="Número de documento"
          name="userDocumentNumber"
          type="text"
          value={formData.userDocumentNumber}
          placeholder="Ingrese su documento"
          onChange={handleChange}
          error={errors.userDocumentNumber}
        />

        <Input
          label="Nombre completo"
          name="userName"
          type="text"
          value={formData.userName}
          placeholder="Ingrese su nombre"
          onChange={handleChange}
          error={errors.userName}
        />

        <div className="flex items-center gap-3 py-0.5">
          <span className="font-label text-text-primary text-small">Estado</span>
          <StatusSwitch
            checked={Boolean(formData.isActive)}
            onChange={(checked) =>
              setFormData((prev) => ({ ...prev, isActive: checked }))
            }
          />
        </div>

        <Input
          label="Correo electrónico"
          name="userEmail"
          type="email"
          value={formData.userEmail}
          placeholder="Ingrese correo"
          onChange={handleChange}
          error={errors.userEmail}
        />

        <Input
          label="Confirmar correo electrónico"
          name="confirmEmail"
          type="email"
          value={formData.confirmEmail}
          placeholder="Confirme correo"
          onChange={handleChange}
          error={errors.confirmEmail}
        />

        {mode === "create" && (
          <Input
            label="Contraseña"
            name="userPassword"
            type="password"
            value={formData.userPassword}
            placeholder="Ingrese contraseña"
            onChange={handleChange}
            error={errors.userPassword}
          />
        )}
      </div>

      <div className="flex flex-col justify-between gap-4">
        <div>
          <span className="font-label text-text-primary text-small block mb-1 text-center">
            Foto de perfil (opcional)
          </span>
          <FileInput
            value={formData.userImage}
            onChange={(files) => {
              setFormData((prev) => ({ ...prev, userImage: files }));
              setErrors((prev) => ({ ...prev, userImage: undefined }));
            }}
            multiple={false}
            accept={IMAGE_ACCEPT}
            validateFile={validateImageFile}
            hint={IMAGE_HINT}
            label="Subir foto"
            error={errors.userImage}
          />
        </div>

        <div className="space-y-2.5">
          <Input
            label="Dirección"
            name="address"
            type="text"
            value={formData.address}
            placeholder="Ingrese dirección"
            onChange={handleChange}
            error={errors.address}
          />

          <Input
            label="Número telefónico"
            name="userPhone"
            type="tel"
            value={formData.userPhone}
            placeholder="Ingrese número"
            onChange={handleChange}
            error={errors.userPhone}
          />
        </div>
      </div>

      <div className="flex flex-col justify-between gap-3 md:col-span-2 lg:col-span-1">
        <div className="bg-surface-muted border border-border-strong p-3.5 rounded-shape-lg text-text-primary space-y-2.5">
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
            error={errors.role}
            required
          />

          <div className="space-y-1.5 pt-2 border-t border-border-strong">
            <Checkbox
              id="form-isStaff"
              name="isStaff"
              label="Administrador"
              checked={Boolean(formData.isStaff)}
              onChange={handleChange}
              disabled={!canToggleStaff}
            />

            <Checkbox
              id="form-isSuperUser"
              name="isSuperUser"
              label="Superusuario"
              checked={Boolean(formData.isSuperUser) && canToggleSuperuser}
              onChange={handleChange}
              disabled={!canToggleSuperuser}
            />
            {errors.isSuperUser && (
              <span className="text-error text-small block" role="alert">
                {errors.isSuperUser}
              </span>
            )}
          </div>

          {!hasElevatedPrivileges && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-border-strong">
              <Input
                label="Fecha de inicio"
                name="startDate"
                type="date"
                value={formData.startDate}
                onChange={handleChange}
                error={errors.startDate}
              />
              <Input
                label="Fecha de finalización"
                name="endDate"
                type="date"
                value={formData.endDate}
                onChange={handleChange}
                error={errors.endDate}
              />
            </div>
          )}
        </div>

        <div
          className={`data-consent ${
            errors.dataConsent ? "data-consent--invalid" : ""
          }`}
        >
          <Checkbox
            id="dataConsent"
            name="dataConsent"
            checked={Boolean(formData.dataConsent)}
            onChange={(e) => {
              handleChange(e);
              const { checked } = e.target;
              setErrors((prev) => ({
                ...prev,
                dataConsent: checked ? undefined : DATA_CONSENT_ERROR,
              }));
            }}
            required
            invalid={Boolean(errors.dataConsent)}
            describedBy={errors.dataConsent ? "dataConsent-error" : undefined}
            className="data-consent__checkbox !items-start !text-small"
            label={
              <>
                El titular de los datos autoriza su tratamiento conforme a la{" "}
                <DataPolicyLink /> (Acuerdo 0013 de 2019).
              </>
            }
          />
          {errors.dataConsent && (
            <p id="dataConsent-error" className="data-consent__error" role="alert">
              {errors.dataConsent}
            </p>
          )}
        </div>

        <div className="flex gap-3 items-center justify-end pt-1 max-sm:flex-col-reverse max-sm:items-stretch max-sm:*:w-full">
          <Button
            variant="secondary"
            size="sm"
            type="button"
            onClick={() =>
              onCancel?.(isFormDirty(formData, initialData ?? DEFAULT_FORM_DATA))
            }
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={isSubmitting || !formData.dataConsent}
            title={
              formData.dataConsent
                ? undefined
                : "Acepta la política de tratamiento de datos para continuar"
            }
            className="w-full md:w-auto px-10 font-bold shadow-elevation-1"
          >
            {isSubmitting
              ? "Guardando..."
              : mode === "edit"
              ? "Guardar Cambios"
              : "Crear Usuario"}
          </Button>
        </div>
      </div>
    </form>
  );
}