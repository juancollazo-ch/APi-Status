import express from "express";
import axios from "axios";
import * as cheerio from "cheerio";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());

// ------------------------------------------------------------
// 🧠 Función genérica: verificar estado HTTP
// ------------------------------------------------------------
/**
 * Verifica el estado de un servicio mediante una petición HTTP
 * @param {string} name - Nombre del servicio
 * @param {string} url - URL del endpoint a verificar
 * @param {string} method - Método HTTP (GET, POST, etc.)
 * @returns {Object} Estado del servicio con código, tiempo de respuesta y status
 */
async function checkServiceStatus(name, url, method = "GET") {
  const startTime = Date.now();
  try {
    // Hace la petición sin lanzar error por códigos de estado
    const response = await axios({
      method,
      url,
      timeout: 7000,
      validateStatus: () => true, // Acepta cualquier código de respuesta
    });

    const ms = Date.now() - startTime;
    const code = response.status;
    // Considera online si responde con códigos comunes (incluso errores controlados)
    const isOnline = [200, 401, 404, 405].includes(code);

    console.log(
      `🛰️ [${name}] → ${url} | Estado: ${isOnline ? "✅ ONLINE" : "❌ OFFLINE"} | Código: ${code} | ${ms}ms`
    );

    return {
      name,
      url,
      status: isOnline ? "online" : "offline",
      code,
      responseTime: `${ms}ms`,
    };
  } catch (error) {
    // Si hay error de red o timeout
    const ms = Date.now() - startTime;
    console.error(`🚨 [${name}] → ${url} | ERROR: ${error.message} | ${ms}ms`);
    return {
      name,
      url,
      status: "offline",
      code: "no_response",
      error: error.message,
      responseTime: `${ms}ms`,
    };
  }
}

// ------------------------------------------------------------
// 🤖 OpenAI
// ------------------------------------------------------------
/**
 * Consulta el estado de OpenAI desde su API oficial de status
 * Interpreta los indicadores: none/minor/major/critical
 */
async function getOpenAIStatus() {
  const startTime = Date.now();
  try {
    const response = await axios.get("https://status.openai.com/api/v2/status.json", { timeout: 7000 });
    const ms = Date.now() - startTime;
    const indicator = response.data.status?.indicator || "unknown";
    let status = "online";

    // Mapea los indicadores de OpenAI a nuestros estados
    if (indicator === "critical" || indicator === "major") status = "offline";
    else if (indicator === "minor") status = "warning";

    return {
      name: "OpenAI",
      status,
      code: 200,
      responseTime: `${ms}ms`,
    };
  } catch (error) {
    const ms = Date.now() - startTime;
    return { name: "OpenAI", status: "offline", code: "no_response", responseTime: `${ms}ms` };
  }
}

// ------------------------------------------------------------
// 🌍 Backblaze S3
// ------------------------------------------------------------
/**
 * Parsea la página de estado de Backblaze usando web scraping
 * Extrae el estado de cada región analizando los indicadores visuales
 */
async function parseBackblazeStatus() {
  const startTime = Date.now();
  try {
    const { data } = await axios.get("https://status.backblaze.com/", { timeout: 7000 });
    const ms = Date.now() - startTime;
    const $ = cheerio.load(data);

    const regions = [];
    // Busca cada región en la página de status
    $(".sb-item.ry-01").each((_, el) => {
      const region = $(el).find("h3").text().trim();
      const message = $(el).find("p").last().text().trim();
      const imgAlt = $(el).find("img[alt*='Circle']").attr("alt") || "";
      let status = "unknown";

      // Interpreta el color del círculo de estado
      if (imgAlt.includes("Green")) status = "online";
      else if (imgAlt.includes("Yellow")) status = "warning";
      else if (imgAlt.includes("Red")) status = "offline";

      regions.push({ region, status, message });
    });

    // Si todas las regiones están online, el servicio está online
    const allOnline = regions.every(r => r.status === "online");
    const status = allOnline ? "online" : "warning";

    return {
      name: "Backblaze S3",
      status,
      code: 200,
      responseTime: `${ms}ms`,
    };
  } catch (err) {
    const ms = Date.now() - startTime;
    return { name: "Backblaze S3", status: "offline", code: "no_response", responseTime: `${ms}ms` };
  }
}

// ------------------------------------------------------------
// 📱 Meta APIs (WhatsApp)
// ------------------------------------------------------------
/**
 * Consulta el estado de las APIs de Meta (WhatsApp Business)
 * Filtra específicamente los servicios de Cloud API
 */
async function getMetaAPIsStatus() {
  const startTime = Date.now();
  try {
    const response = await axios.get("https://metastatus.com/data/orgs.json", { timeout: 7000 });
    const ms = Date.now() - startTime;
    const data = response.data;

    // Busca el servicio de WhatsApp Business API
    const whatsappData = data.find(service => service.id === "whatsapp-business-api");
    if (!whatsappData) {
      return { name: "Meta APIs", status: "error", code: 404, responseTime: `${ms}ms` };
    }

    // Filtra solo los servicios de Cloud API
    const cloudApiServices = whatsappData.services.filter(srv =>
      srv.name.includes("Cloud API")
    );

    // Verifica si todos los servicios están sin problemas
    const allOk = cloudApiServices.every(srv =>
      srv.status.includes("No known issues")
    );

    const status = allOk ? "online" : "warning";

    return {
      id: whatsappData.id,
      name: whatsappData.name,
      status,
      code: 200,
      responseTime: `${ms}ms`,
    };
  } catch (err) {
    const ms = Date.now() - startTime;
    return { name: "Meta APIs", status: "offline", code: "no_response", responseTime: `${ms}ms` };
  }
}

// ------------------------------------------------------------
// 🌐 Endpoint principal
// ------------------------------------------------------------
/**
 * GET /api/service-status
 * Retorna el estado de todos los servicios configurados
 * Ejecuta todas las verificaciones en paralelo para mayor velocidad
 */
app.get("/api/service-status", async (_req, res) => {
  try {
    // Ejecuta todas las verificaciones simultáneamente
    const [openaiData, dropiData, backblazeData, metaData] = await Promise.all([
      getOpenAIStatus(),
      checkServiceStatus("Dropi", "https://api.dropi.co"),
      parseBackblazeStatus(),
      getMetaAPIsStatus(),
    ]);

    res.json({
      updatedAt: new Date().toISOString(),
      services: [openaiData, dropiData, backblazeData, metaData],
    });
  } catch (error) {
    console.error("Error en /api/service-status:", error);
    res.status(500).json({ error: "Error al obtener el estado de los servicios" });
  }
});

// ------------------------------------------------------------
// 🧭 Endpoint base
// ------------------------------------------------------------
app.get("/", (_req, res) => {
  res.send("✅ API de Estado funcionando correctamente");
});

// ------------------------------------------------------------
// 🚀 Servidor
// ------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 Servidor escuchando en http://localhost:${PORT}`);
});
