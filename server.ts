import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const REGISTRY_FILE = path.join(UPLOADS_DIR, "registry.json");

// Ensure uploads folder and registry JSON exist
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(REGISTRY_FILE)) {
  fs.writeFileSync(REGISTRY_FILE, JSON.stringify({}, null, 2), "utf-8");
}

// Interfaces
interface FileRecord {
  id: string; // e.g. plagbox-123456ab
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadDate: string;
  deleteToken: string;
}

interface Registry {
  [id: string]: FileRecord;
}

// Helpers for reading/writing registry
function readRegistry(): Registry {
  try {
    const data = fs.readFileSync(REGISTRY_FILE, "utf-8");
    return JSON.parse(data) as Registry;
  } catch (error) {
    console.error("Error reading registry:", error);
    return {};
  }
}

function writeRegistry(registry: Registry) {
  try {
    fs.writeFileSync(REGISTRY_FILE, JSON.stringify(registry, null, 2), "utf-8");
  } catch (error) {
    console.error("Error writing registry:", error);
  }
}

// Generate secure ID: 6 digits + 2 letters (lowercase)
function generatePlagboxId(): string {
  let digits = "";
  for (let i = 0; i < 6; i++) {
    digits += Math.floor(Math.random() * 10).toString();
  }
  let letters = "";
  const alphabet = "abcdefghijklmnopqrstuvwxyz";
  for (let i = 0; i < 2; i++) {
    letters += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `plagbox-${digits}${letters}`;
}

// Generate delete token
function generateDeleteToken(): string {
  let token = "";
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  for (let i = 0; i < 16; i++) {
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token;
}

// Multer Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    // We generate the custom Plagbox ID here
    const id = generatePlagboxId();
    const ext = path.extname(file.originalname).toLowerCase();
    // Save as plagbox-123456ab.ext
    cb(null, `${id}${ext}`);
  },
});

// Multer Upload middleware (Max 100MB)
const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100 MB
});

// Middleware for CORS (critical for external API / CLI tool usage)
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization, x-delete-token");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS, DELETE");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

// Parse body json and urlencoded
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- API ROUTES ---

// 1. Get API Documentation
app.get("/api/docs", (req, res) => {
  const hostUrl = process.env.APP_URL || `http://localhost:${PORT}`;
  res.json({
    service: "Plagbox API",
    version: "1.0.0",
    description: "Hébergement de fichiers ultra-rapide jusqu'à 100 Mo. Tous types de fichiers acceptés.",
    endpoints: [
      {
        method: "POST",
        path: "/api/upload",
        contentType: "multipart/form-data",
        parameters: {
          file: "Le fichier à héberger (max 100 Mo)."
        },
        responses: {
          200: {
            success: true,
            url: `${hostUrl}/plagbox-123456ab.ext`,
            id: "plagbox-123456ab",
            filename: "plagbox-123456ab.ext",
            originalName: "photo.png",
            size: 45812,
            mimeType: "image/png",
            deleteToken: "aBcD1234XyZ789"
          },
          400: { error: "Aucun fichier fourni ou fichier trop volumineux (max 100 Mo)." }
        }
      },
      {
        method: "GET",
        path: "/api/file/:id",
        description: "Récupérer les métadonnées d'un fichier hébergé.",
        responses: {
          200: {
            id: "plagbox-123456ab",
            originalName: "photo.png",
            filename: "plagbox-123456ab.ext",
            mimeType: "image/png",
            size: 45812,
            uploadDate: "2026-07-05T22:00:00.000Z",
            url: `${hostUrl}/plagbox-123456ab.ext`
          },
          404: { error: "Fichier non trouvé." }
        }
      },
      {
        method: "DELETE",
        path: "/api/file/:id",
        description: "Supprimer un fichier hébergé en utilisant son token de suppression.",
        parameters: {
          token: "Token de suppression (à passer dans le header 'x-delete-token' ou en paramètre de requête '?token=...')."
        },
        responses: {
          200: { success: true, message: "Fichier supprimé avec succès." },
          401: { error: "Token de suppression invalide." },
          404: { error: "Fichier non trouvé." }
        }
      },
      {
        method: "GET",
        path: "/api/stats",
        description: "Statistiques globales de la plateforme Plagbox.",
        responses: {
          200: {
            totalFiles: 42,
            totalSize: 104857600,
            formattedTotalSize: "100.00 MB"
          }
        }
      }
    ]
  });
});

// 2. Upload Endpoint
app.post("/api/upload", (req, res) => {
  upload.single("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ error: "Fichier trop volumineux. La taille maximale autorisée est de 100 Mo." });
      }
      return res.status(400).json({ error: err.message });
    } else if (err) {
      return res.status(500).json({ error: "Une erreur est survenue lors de l'envoi du fichier." });
    }

    if (!req.file) {
      return res.status(400).json({ error: "Aucun fichier n'a été fourni." });
    }

    // Get generated filename (e.g. plagbox-123456ab.png)
    const filename = req.file.filename;
    // Extract base id (plagbox-123456ab)
    const ext = path.extname(filename);
    const id = filename.replace(ext, "");
    
    const deleteToken = generateDeleteToken();
    const fileRecord: FileRecord = {
      id,
      originalName: req.file.originalname,
      filename,
      mimeType: req.file.mimetype || "application/octet-stream",
      size: req.file.size,
      uploadDate: new Date().toISOString(),
      deleteToken,
    };

    // Save record to registry
    const registry = readRegistry();
    registry[id] = fileRecord;
    writeRegistry(registry);

    const hostUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
    const fileUrl = `${hostUrl}/${filename}`;

    return res.json({
      success: true,
      url: fileUrl,
      id,
      filename,
      originalName: fileRecord.originalName,
      size: fileRecord.size,
      mimeType: fileRecord.mimeType,
      deleteToken,
    });
  });
});

// 3. Get file metadata
app.get("/api/file/:id", (req, res) => {
  const id = req.params.id;
  const registry = readRegistry();
  const fileRecord = registry[id];

  if (!fileRecord) {
    return res.status(404).json({ error: "Fichier non trouvé." });
  }

  // Double check if file exists on disk
  const filePath = path.join(UPLOADS_DIR, fileRecord.filename);
  if (!fs.existsSync(filePath)) {
    // Clean up registry if file was deleted on disk
    delete registry[id];
    writeRegistry(registry);
    return res.status(404).json({ error: "Fichier non trouvé sur le serveur." });
  }

  const hostUrl = process.env.APP_URL || `${req.protocol}://${req.get("host")}`;
  return res.json({
    id: fileRecord.id,
    originalName: fileRecord.originalName,
    filename: fileRecord.filename,
    mimeType: fileRecord.mimeType,
    size: fileRecord.size,
    uploadDate: fileRecord.uploadDate,
    url: `${hostUrl}/${fileRecord.filename}`,
  });
});

// 4. Delete file
app.delete("/api/file/:id", (req, res) => {
  const id = req.params.id;
  const token = req.headers["x-delete-token"] || req.query.token;

  if (!token) {
    return res.status(401).json({ error: "Token de suppression manquant." });
  }

  const registry = readRegistry();
  const fileRecord = registry[id];

  if (!fileRecord) {
    return res.status(404).json({ error: "Fichier non trouvé." });
  }

  if (fileRecord.deleteToken !== token) {
    return res.status(401).json({ error: "Token de suppression invalide." });
  }

  // Delete file from disk
  const filePath = path.join(UPLOADS_DIR, fileRecord.filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }

  // Remove from registry
  delete registry[id];
  writeRegistry(registry);

  return res.json({ success: true, message: "Fichier supprimé avec succès." });
});

// 5. Global platform stats
app.get("/api/stats", (req, res) => {
  const registry = readRegistry();
  const records = Object.values(registry);
  const totalFiles = records.length;
  const totalSize = records.reduce((sum, item) => sum + item.size, 0);

  // Helper to format bytes
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return res.json({
    totalFiles,
    totalSize,
    formattedTotalSize: formatBytes(totalSize),
  });
});


// --- DIRECT FILE SERVING ROUTE ---
// Matches custom IDs with optional extension, e.g., /plagbox-123456ab.png
// ID is always plagbox- followed by 6 digits and 2 letters.
app.get("/plagbox-:idWithExt", (req, res, next) => {
  const idWithExt = req.params.idWithExt; // e.g. "123456ab.png" or "123456ab"
  
  // Find extension and base ID
  const ext = path.extname(idWithExt);
  const id = "plagbox-" + idWithExt.replace(ext, "");

  const registry = readRegistry();
  const fileRecord = registry[id];

  if (!fileRecord) {
    return res.status(404).send("Fichier non trouvé sur Plagbox.");
  }

  const filePath = path.join(UPLOADS_DIR, fileRecord.filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).send("Fichier physique introuvable sur le serveur.");
  }

  // Set appropriate mime-type and disposition headers
  res.setHeader("Content-Type", fileRecord.mimeType);
  // For images, PDFs, audio, video: view in-browser (inline)
  // For other files: force download
  const inlineTypes = ["image", "video", "audio", "text", "application/pdf"];
  const isInline = inlineTypes.some((type) => fileRecord.mimeType.startsWith(type));

  if (isInline) {
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(fileRecord.originalName)}"`);
  } else {
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(fileRecord.originalName)}"`);
  }

  return res.sendFile(filePath);
});


// --- VITE MIDDLEWARE SETUP / STATIC BUILD SERVING ---
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    // SPA fallback
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Plagbox server running on port ${PORT}`);
  });
}

startServer();
