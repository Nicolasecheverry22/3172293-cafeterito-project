// backend/src/features/health/health.routes.js
// Health check público para Render: confirma que el proceso responde y que la BD acepta consultas.

import { Router } from "express";
import { pool } from "../../config/db.js";

const router = Router();

router.get("/", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ status: "ok" });
  } catch (err) {
    // 503: Render marca la instancia como no saludable y no le enruta tráfico
    console.error("Health check: la base de datos no responde", err.message);
    res.status(503).json({ status: "error", database: "unreachable" });
  }
});

export default router;
