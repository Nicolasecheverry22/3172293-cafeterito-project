import { z } from "zod";
import { imageFilesField } from "@/shared/utils/image";

export const USER_ROLES = ["Mesero", "Cocinero", "Cajero", "Invitado"];
const NAME_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/;

export function createEditUserSchema({
  actorIsSuperuser = false,
  targetWasStaff = false,
  targetWasSuperuser = false,
} = {}) {
  return z
    .object({
      userDocumentTypes: z
        .string()
        .trim()
        .min(1, "Debe seleccionar un tipo de documento"),
      userDocumentNumber: z
        .string()
        .trim()
        .regex(
          /^\d{1,15}$/,
          "El documento debe ser numérico y tener máximo 15 dígitos"
        ),
      userName: z
        .string()
        .trim()
        .min(3, "El nombre debe tener mínimo 3 caracteres")
        .max(100, "El nombre es demasiado largo")
        .regex(NAME_REGEX, "El nombre solo puede contener letras y espacios"),
      userPhone: z
        .string()
        .trim()
        .regex(/^\d{7,15}$/, "El teléfono debe tener entre 7 y 15 dígitos"),
      userEmail: z
        .string()
        .trim()
        .min(1, "El correo es requerido")
        .email("Debe ingresar un correo válido"),
      role: z
        .string()
        .trim()
        .min(1, "Debes seleccionar un rol obligatorio")
        .refine((val) => USER_ROLES.includes(val), {
          message:
            "Selecciona un rol válido (Mesero, Cocinero, Cajero o Invitado)",
        }),
      isStaff: z.boolean(),
      isSuperUser: z.boolean(),
      isActive: z.boolean(),
      userImage: imageFilesField(),
    })
    .superRefine((data, ctx) => {
      if (data.isSuperUser && !actorIsSuperuser) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Solo un superusuario puede otorgar el privilegio de superusuario",
          path: ["isSuperUser"],
        });
      }
      if (targetWasSuperuser && !data.isSuperUser && !actorIsSuperuser) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Solo un superusuario puede revocar el privilegio de superusuario",
          path: ["isSuperUser"],
        });
      }
      if (targetWasStaff && !data.isStaff && !actorIsSuperuser) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "No puedes quitar el estado de administrador a otro administrador",
          path: ["isStaff"],
        });
      }
    });
}