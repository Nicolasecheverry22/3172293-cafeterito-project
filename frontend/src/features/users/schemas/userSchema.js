import { z } from "zod";
import { imageFilesField } from "@/shared/utils/image";
import { users as existingUsers } from "../data/users";

export const USER_ROLES = ["Mesero", "Cocinero", "Cajero", "Invitado"];

const NAME_REGEX = /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]+$/;

export function createUserSchema({
  currentUserId = null,
  actorIsSuperuser = false,
} = {}) {
  return z
    .object({
      userName: z
        .string()
        .trim()
        .min(3, "El nombre debe tener mínimo 3 caracteres")
        .max(100, "El nombre es demasiado largo")
        .regex(NAME_REGEX, "El nombre solo puede contener letras y espacios"),

      userEmail: z
        .string()
        .trim()
        .min(1, "El correo es requerido")
        .email("Debe ingresar un correo válido"),

      confirmEmail: z.string().trim().optional(),

      userPhone: z
        .string()
        .trim()
        .regex(/^\d{7,15}$/, "El teléfono debe tener entre 7 y 15 dígitos"),

      address: z
        .string()
        .trim()
        .refine((v) => v === "" || (v.length >= 10 && v.length <= 100), {
          message: "La dirección debe tener entre 10 y 100 caracteres",
        })
        .optional(),

      userImage: imageFilesField(),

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

      userPassword: z
        .string()
        .min(10, "La contraseña debe tener mínimo 10 caracteres")
        .max(64, "La contraseña debe tener máximo 64 caracteres")
        .regex(/[A-Z]/, "Debe contener al menos una mayúscula")
        .regex(/[a-z]/, "Debe contener al menos una minúscula")
        .regex(/[0-9]/, "Debe contener al menos un número")
        .regex(/[^A-Za-z0-9]/, "Debe contener al menos un carácter especial"),

      isActive: z.boolean(),
      isStaff: z.boolean(),
      isSuperUser: z.boolean(),

      role: z
        .string()
        .trim()
        .min(1, "Debes seleccionar un rol obligatorio")
        .refine((val) => USER_ROLES.includes(val), {
          message:
            "Selecciona un rol válido (Mesero, Cocinero, Cajero o Invitado)",
        }),

      startDate: z.string().optional(),
      endDate: z.string().optional(),

      dataConsent: z.literal(true, {
        message: "Debes aceptar la política de tratamiento de datos para continuar",
      }),
    })
    .refine(
      (data) =>
        data.confirmEmail === undefined ||
        data.userEmail.toLowerCase() === data.confirmEmail.toLowerCase(),
      {
        message: "Los correos electrónicos no coinciden",
        path: ["confirmEmail"],
      }
    )
    .refine(
      (data) =>
        !existingUsers.some(
          (user) =>
            user.userEmail?.toLowerCase() === data.userEmail?.toLowerCase() &&
            user.id !== currentUserId
        ),
      { message: "Este correo ya está registrado", path: ["userEmail"] }
    )
    .refine(
      (data) =>
        !existingUsers.some((user) => {
          const docInUser =
            user.userDocumentNumber || user.userDocument || user.documentNumber;
          return (
            docInUser?.toString().trim() ===
              data.userDocumentNumber?.toString().trim() &&
            user.id !== currentUserId
          );
        }),
      {
        message: "Este número de documento ya está registrado",
        path: ["userDocumentNumber"],
      }
    )
    .refine(
      (data) =>
        !existingUsers.some(
          (user) =>
            user.userPhone?.toString().trim() ===
              data.userPhone?.toString().trim() && user.id !== currentUserId
        ),
      { message: "Este número de teléfono ya está registrado", path: ["userPhone"] }
    )
    .superRefine((data, ctx) => {
      if (data.isSuperUser && !actorIsSuperuser) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message:
            "Solo un superusuario puede otorgar el privilegio de superusuario",
          path: ["isSuperUser"],
        });
      }

      const hasElevated = data.isSuperUser || data.isStaff;
      if (!hasElevated && !data.startDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Debe ingresar la fecha de inicio",
          path: ["startDate"],
        });
      }
    });
}

export const userSchema = createUserSchema();