import { settingsService } from "./settings.service.js";
import { isAdmin } from "../access/access.service.js";

// Los errores (httpError o de BD) los atiende el middleware global (Express 5).
export const settingsController = {
  // Administrador: configuración completa. Resto: solo los datos operativos (tableCount).
  async get(req, res) {
    const settings = await settingsService.get();
    res.json(isAdmin(req.auth) ? settings : { tableCount: settings.tableCount });
  },

  async update(req, res) {
    const settings = await settingsService.update(req.body, req.user.id);
    res.json({ message: "Configuración actualizada", settings });
  },
};
