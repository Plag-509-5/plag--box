import React, { useState, useEffect, useRef } from "react";
import { 
  UploadCloud, 
  File, 
  FileText, 
  Image as ImageIcon, 
  Video, 
  Music, 
  Trash2, 
  Copy, 
  Check, 
  BookOpen, 
  BarChart3, 
  Download, 
  AlertCircle, 
  ArrowLeft, 
  ExternalLink, 
  Lock, 
  Layers, 
  Terminal,
  Clock,
  HelpCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

// Types
interface FileMetadata {
  id: string;
  url: string;
  filename: string;
  originalName: string;
  size: number;
  mimeType: string;
  uploadDate: string;
  deleteToken?: string;
}

interface ServerStats {
  totalFiles: number;
  totalSize: number;
  formattedTotalSize: string;
}

export default function App() {
  // Navigation tabs
  const [activeTab, setActiveTab] = useState<"upload" | "history" | "api" | "stats">("upload");
  
  // State for upload
  const [dragActive, setDragActive] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<FileMetadata | null>(null);
  
  // State for user upload history
  const [history, setHistory] = useState<FileMetadata[]>([]);
  const [deletedId, setDeletedId] = useState<string | null>(null);
  
  // State for clipboard notification
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // State for global stats
  const [stats, setStats] = useState<ServerStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // State for the direct preview page
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewMetadata, setPreviewMetadata] = useState<FileMetadata | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState<string | null>(null);

  // Refs
  const fileInputRef = useRef<HTMLInputElement>(null);

  // API language tab in Docs
  const [apiLang, setApiLang] = useState<"curl" | "javascript" | "python">("curl");

  // Determine current origin
  const appOrigin = typeof window !== "undefined" ? window.location.origin : "https://plagbox.example.com";

  // Check URL pathname for direct plagbox file preview
  useEffect(() => {
    const path = window.location.pathname;
    const match = path.match(/^\/plagbox-([0-9]{6}[a-zA-Z]{2})$/);
    if (match) {
      const fullId = `plagbox-${match[1]}`;
      setPreviewId(fullId);
      fetchPreviewMetadata(fullId);
    }
  }, []);

  // Fetch file metadata for preview
  const fetchPreviewMetadata = async (id: string) => {
    setPreviewLoading(true);
    setPreviewError(null);
    try {
      const response = await fetch(`/api/file/${id}`);
      if (!response.ok) {
        throw new Error("Ce fichier n'existe pas ou a été supprimé.");
      }
      const data = (await response.json()) as FileMetadata;
      setPreviewMetadata(data);

      // If it's a text file and small (< 1MB), fetch preview content
      if (data.mimeType.startsWith("text/") && data.size < 1024 * 1024) {
        try {
          const textResponse = await fetch(data.url);
          if (textResponse.ok) {
            const txt = await textResponse.text();
            setTextPreview(txt.slice(0, 10000)); // Limit preview to 10k chars
          }
        } catch (e) {
          console.warn("Failed to load text preview", e);
        }
      }
    } catch (error: any) {
      setPreviewError(error.message || "Impossible de récupérer les métadonnées du fichier.");
    } finally {
      setPreviewLoading(false);
    }
  };

  // Load history from localStorage
  useEffect(() => {
    const saved = localStorage.getItem("plagbox_history");
    if (saved) {
      try {
        setHistory(JSON.parse(saved) as FileMetadata[]);
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }
  }, []);

  // Fetch Stats when stats tab is opened
  useEffect(() => {
    if (activeTab === "stats") {
      fetchStats();
    }
  }, [activeTab]);

  const fetchStats = async () => {
    setLoadingStats(true);
    try {
      const response = await fetch("/api/stats");
      if (response.ok) {
        const data = (await response.json()) as ServerStats;
        setStats(data);
      }
    } catch (error) {
      console.error("Failed to fetch stats", error);
    } finally {
      setLoadingStats(false);
    }
  };

  // Drag over handler
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  // Drop handler
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  // Manual select handler
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const validateAndSetFile = (file: File) => {
    setUploadError(null);
    setUploadResult(null);

    // 100 MB Limit
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      setUploadError("Fichier trop lourd. La limite stricte est de 100 Mo.");
      setUploadFile(null);
      return;
    }

    setUploadFile(file);
    // Auto-trigger upload on select for smooth UX
    triggerUpload(file);
  };

  const triggerUpload = async (fileToUpload: File) => {
    setUploading(true);
    setUploadProgress(10);
    setUploadError(null);

    const formData = new FormData();
    formData.append("file", fileToUpload);

    try {
      // Simulate progress steps (standard XHR can provide real ones, we can mock beautifully)
      const progressInterval = setInterval(() => {
        setUploadProgress((prev) => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Une erreur est survenue pendant l'envoi.");
      }

      const resultData = (await response.json()) as FileMetadata;
      setUploadResult(resultData);

      // Save to localStorage history
      const currentHistory = [...history];
      currentHistory.unshift(resultData);
      setHistory(currentHistory);
      localStorage.setItem("plagbox_history", JSON.stringify(currentHistory));

      // Reset file input
      setUploadFile(null);
    } catch (err: any) {
      setUploadError(err.message || "Erreur de connexion avec le serveur.");
    } finally {
      setUploading(false);
    }
  };

  // Copy link helper
  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => {
      setCopiedId(null);
    }, 2000);
  };

  // Delete file handler
  const handleDeleteFile = async (id: string, token: string) => {
    if (!confirm("Voulez-vous vraiment supprimer ce média de Plagbox ? Cette action est irréversible.")) {
      return;
    }

    setDeletedId(id);
    try {
      const response = await fetch(`/api/file/${id}?token=${token}`, {
        method: "DELETE",
      });

      if (response.ok) {
        const updatedHistory = history.filter((item) => item.id !== id);
        setHistory(updatedHistory);
        localStorage.setItem("plagbox_history", JSON.stringify(updatedHistory));
      } else {
        alert("Impossible de supprimer le fichier.");
      }
    } catch (err) {
      console.error("Delete failed", err);
      alert("Erreur réseau lors de la suppression.");
    } finally {
      setDeletedId(null);
    }
  };

  // Format File Size
  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "Ko", "Mo", "Go"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  // Icon selector based on mimetype
  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith("image/")) return <ImageIcon className="w-8 h-8 text-emerald-400" />;
    if (mimeType.startsWith("video/")) return <Video className="w-8 h-8 text-teal-400" />;
    if (mimeType.startsWith("audio/")) return <Music className="w-8 h-8 text-sky-400" />;
    if (mimeType.startsWith("text/")) return <FileText className="w-8 h-8 text-amber-400" />;
    return <File className="w-8 h-8 text-zinc-400" />;
  };

  // Direct download handler
  const handleDownloadFile = (url: string, originalName: string) => {
    const link = document.createElement("a");
    link.href = url;
    link.download = originalName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Render File Preview screen
  if (previewId) {
    return (
      <div id="plagbox-preview-container" className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          {/* Subtle glowing accent */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-transparent via-emerald-500 to-transparent blur-sm"></div>

          {previewLoading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-12 h-12 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-zinc-400 font-mono text-sm">Chargement du fichier...</p>
            </div>
          ) : previewError ? (
            <div className="text-center py-8 space-y-6">
              <div className="mx-auto w-16 h-16 bg-red-950/30 border border-red-500/20 rounded-full flex items-center justify-center text-red-500">
                <AlertCircle className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold text-zinc-50">Média introuvable</h2>
                <p className="text-zinc-400 text-sm max-w-md mx-auto">
                  Ce fichier n'existe pas ou a expiré. Plagbox ne conserve que les fichiers valides.
                </p>
              </div>
              <a 
                href="/" 
                className="inline-flex items-center space-x-2 px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 transition text-sm font-medium rounded-xl border border-zinc-700 text-zinc-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Retour à l'accueil</span>
              </a>
            </div>
          ) : previewMetadata ? (
            <div className="space-y-6">
              {/* Back to Home Header */}
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <a 
                  href="/" 
                  className="inline-flex items-center space-x-1.5 text-zinc-400 hover:text-emerald-400 text-sm font-medium transition"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Nouveau transfert</span>
                </a>
                <span className="text-xs font-mono text-zinc-500 bg-zinc-950 border border-zinc-800/80 px-2 py-1 rounded-md">
                  {previewMetadata.id}
                </span>
              </div>

              {/* File details */}
              <div className="flex items-start space-x-4">
                <div className="p-3 bg-zinc-950 rounded-xl border border-zinc-800">
                  {getFileIcon(previewMetadata.mimeType)}
                </div>
                <div className="space-y-1 flex-1 min-w-0">
                  <h1 className="text-lg font-semibold text-zinc-100 truncate" title={previewMetadata.originalName}>
                    {previewMetadata.originalName}
                  </h1>
                  <p className="text-xs font-mono text-zinc-400 flex items-center space-x-2">
                    <span>{formatSize(previewMetadata.size)}</span>
                    <span className="text-zinc-600">•</span>
                    <span>{previewMetadata.mimeType}</span>
                  </p>
                </div>
              </div>

              {/* Media viewer / preview */}
              <div className="mt-6 bg-zinc-950 rounded-xl border border-zinc-800 p-4 flex items-center justify-center overflow-hidden min-h-[180px]">
                {previewMetadata.mimeType.startsWith("image/") && (
                  <img 
                    src={previewMetadata.url} 
                    alt={previewMetadata.originalName}
                    className="max-h-[300px] w-auto object-contain rounded-md shadow-lg"
                    referrerPolicy="no-referrer"
                  />
                )}
                {previewMetadata.mimeType.startsWith("video/") && (
                  <video 
                    src={previewMetadata.url} 
                    controls 
                    className="max-h-[300px] w-full rounded-md shadow-lg bg-black"
                  />
                )}
                {previewMetadata.mimeType.startsWith("audio/") && (
                  <div className="w-full py-4 px-2">
                    <audio 
                      src={previewMetadata.url} 
                      controls 
                      className="w-full"
                    />
                  </div>
                )}
                {previewMetadata.mimeType.startsWith("text/") && textPreview && (
                  <div className="w-full text-left">
                    <span className="text-xs text-zinc-500 font-mono block mb-2">Aperçu du texte :</span>
                    <pre className="text-xs font-mono text-zinc-300 bg-zinc-900 border border-zinc-800 p-3 rounded-lg overflow-x-auto max-h-[220px] whitespace-pre-wrap">
                      {textPreview}
                    </pre>
                  </div>
                )}
                {!previewMetadata.mimeType.startsWith("image/") && 
                 !previewMetadata.mimeType.startsWith("video/") && 
                 !previewMetadata.mimeType.startsWith("audio/") && 
                 (!previewMetadata.mimeType.startsWith("text/") || !textPreview) && (
                  <div className="text-center py-6 space-y-2">
                    <File className="w-12 h-12 text-zinc-600 mx-auto" />
                    <p className="text-sm text-zinc-400">Aucun aperçu disponible pour ce format de fichier.</p>
                  </div>
                )}
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-zinc-800">
                <button
                  onClick={() => handleDownloadFile(previewMetadata.url, previewMetadata.originalName)}
                  className="flex items-center justify-center space-x-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 active:bg-emerald-600 text-zinc-950 font-semibold rounded-xl text-sm transition-colors cursor-pointer"
                >
                  <Download className="w-4.5 h-4.5" />
                  <span>Télécharger le fichier</span>
                </button>
                <button
                  onClick={() => copyToClipboard(previewMetadata.url, "preview")}
                  className="flex items-center justify-center space-x-2 px-5 py-3 bg-zinc-800 hover:bg-zinc-700 active:bg-zinc-900 text-zinc-100 font-medium rounded-xl text-sm border border-zinc-700 transition cursor-pointer"
                >
                  {copiedId === "preview" ? (
                    <>
                      <Check className="w-4.5 h-4.5 text-emerald-400" />
                      <span className="text-emerald-400">Lien copié !</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4.5 h-4.5" />
                      <span>Copier le lien direct</span>
                    </>
                  )}
                </button>
              </div>

              {/* Notice */}
              <div className="bg-zinc-950/50 border border-zinc-800/80 rounded-xl p-3.5 flex items-start space-x-2.5">
                <Clock className="w-4 h-4 text-zinc-400 mt-0.5" />
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Ce fichier est hébergé de manière sécurisée. Vous pouvez partager ce lien direct. Si vous souhaitez le supprimer, seul l'appareil d'envoi d'origine disposant du jeton peut le faire.
                </p>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  // Render normal Multi-Tab dashboard
  return (
    <div id="plagbox-app-container" className="min-h-screen bg-zinc-950 text-zinc-100 font-sans flex flex-col justify-between">
      {/* Upper Navigation & Branding */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Logo */}
          <a href="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-center justify-center group-hover:border-emerald-500/40 transition">
              <UploadCloud className="w-5.5 h-5.5 text-emerald-400" />
            </div>
            <div className="space-y-0.5">
              <span className="text-xl font-bold tracking-tight text-zinc-50 font-mono">
                PLAG<span className="text-emerald-400">BOX</span>
              </span>
              <span className="block text-[10px] text-zinc-500 uppercase tracking-widest font-mono">hébergement média</span>
            </div>
          </a>

          {/* Nav Tabs */}
          <nav className="flex items-center space-x-1 bg-zinc-900 border border-zinc-800/80 p-1 rounded-xl">
            <button
              onClick={() => setActiveTab("upload")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition cursor-pointer flex items-center space-x-1.5 ${
                activeTab === "upload" 
                  ? "bg-emerald-500 text-zinc-950" 
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              <span>Transférer</span>
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition cursor-pointer flex items-center space-x-1.5 ${
                activeTab === "history" 
                  ? "bg-emerald-500 text-zinc-950" 
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <File className="w-3.5 h-3.5" />
              <span>Mes Fichiers ({history.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("api")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition cursor-pointer flex items-center space-x-1.5 ${
                activeTab === "api" 
                  ? "bg-emerald-500 text-zinc-950" 
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>API Docs</span>
            </button>
            <button
              onClick={() => setActiveTab("stats")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold tracking-wide transition cursor-pointer flex items-center space-x-1.5 ${
                activeTab === "stats" 
                  ? "bg-emerald-500 text-zinc-950" 
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Stats</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-4xl w-full mx-auto px-4 py-8 sm:py-12 flex-1 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {activeTab === "upload" && (
            <motion.div
              key="upload"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6 sm:space-y-8"
            >
              {/* Headline */}
              <div className="text-center space-y-2.5">
                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-zinc-50">
                  Hébergez vos médias instantanément.
                </h1>
                <p className="text-sm sm:text-base text-zinc-400 max-w-lg mx-auto">
                  Déposez n'importe quel type de média (image, vidéo, audio, document) jusqu'à <span className="text-emerald-400 font-semibold font-mono">100 Mo</span> et obtenez un lien direct ultra-rapide.
                </p>
              </div>

              {/* Upload Dropzone */}
              <div 
                className="w-full"
                onDragEnter={handleDrag}
                onDragOver={handleDrag}
                onDragLeave={handleDrag}
                onDrop={handleDrop}
              >
                <div className={`border-2 border-dashed rounded-2xl p-8 sm:p-12 flex flex-col items-center justify-center text-center transition-all ${
                  dragActive 
                    ? "border-emerald-400 bg-emerald-500/5 shadow-emerald-500/5 shadow-2xl" 
                    : "border-zinc-800 bg-zinc-900/50 hover:bg-zinc-900/80 hover:border-zinc-700"
                }`}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
                    id="file-upload-input"
                  />

                  {uploading ? (
                    <div className="space-y-6 w-full max-w-sm">
                      <div className="flex justify-between items-center text-xs font-mono text-zinc-400">
                        <span>Envoi du fichier...</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="w-full bg-zinc-950 rounded-full h-2 overflow-hidden border border-zinc-800/80">
                        <motion.div 
                          className="bg-emerald-500 h-full rounded-full"
                          initial={{ width: 0 }}
                          animate={{ width: `${uploadProgress}%` }}
                          transition={{ duration: 0.1 }}
                        />
                      </div>
                      <p className="text-xs text-zinc-500 animate-pulse font-mono">Merci de patienter, votre lien Plagbox se prépare...</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="w-14 h-14 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-center text-zinc-400 mx-auto shadow-inner group-hover:scale-105 transition-transform">
                        <UploadCloud className="w-7 h-7 text-emerald-400" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-zinc-200">
                          Glissez-déposez votre fichier ici, ou{" "}
                          <button 
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="text-emerald-400 hover:underline font-semibold cursor-pointer focus:outline-none"
                          >
                            parcourez vos dossiers
                          </button>
                        </p>
                        <p className="text-xs text-zinc-500 font-mono">Formats illimités • Max 100 Mo par fichier</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Upload Error Alert */}
              {uploadError && (
                <motion.div 
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-red-950/20 border border-red-500/20 text-red-200 p-4 rounded-xl flex items-start space-x-3 text-sm"
                >
                  <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold block mb-0.5">Échec du transfert</span>
                    <span>{uploadError}</span>
                  </div>
                </motion.div>
              )}

              {/* Upload Success View */}
              {uploadResult && (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4.5 shadow-xl relative overflow-hidden"
                >
                  {/* Banner tag */}
                  <div className="absolute top-0 right-0 bg-emerald-500 text-zinc-950 font-mono text-[9px] font-bold px-2.5 py-1 rounded-bl-lg uppercase tracking-wider">
                    Succès !
                  </div>

                  <div className="flex items-start space-x-3.5">
                    <div className="p-2.5 bg-zinc-950 rounded-xl border border-zinc-800">
                      {getFileIcon(uploadResult.mimeType)}
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      <span className="text-xs font-mono text-emerald-400 block font-medium">FICHIER PRÊT</span>
                      <h4 className="text-sm font-semibold text-zinc-100 truncate" title={uploadResult.originalName}>
                        {uploadResult.originalName}
                      </h4>
                      <p className="text-xs font-mono text-zinc-400">
                        {formatSize(uploadResult.size)} • {uploadResult.mimeType}
                      </p>
                    </div>
                  </div>

                  {/* Direct Link Copy Group */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-400 font-mono flex items-center space-x-1">
                      <span>Lien direct (Raw) :</span>
                    </label>
                    <div className="flex space-x-2">
                      <input 
                        type="text" 
                        readOnly 
                        value={uploadResult.url} 
                        className="bg-zinc-950 border border-zinc-800 text-zinc-200 text-xs font-mono rounded-xl px-4 py-3 flex-1 focus:outline-none focus:border-zinc-700"
                      />
                      <button
                        onClick={() => copyToClipboard(uploadResult.url, uploadResult.id)}
                        className="px-4.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-xl flex items-center justify-center transition cursor-pointer shrink-0"
                      >
                        {copiedId === uploadResult.id ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4 hover:text-emerald-400 transition" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Preview Page Copy Group */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-400 font-mono flex items-center space-x-1">
                      <span>Lien de partage & visualisation (Preview) :</span>
                    </label>
                    <div className="flex space-x-2">
                      <input 
                        type="text" 
                        readOnly 
                        value={`${appOrigin}/${uploadResult.id}`} 
                        className="bg-zinc-950 border border-zinc-800 text-zinc-200 text-xs font-mono rounded-xl px-4 py-3 flex-1 focus:outline-none focus:border-zinc-700"
                      />
                      <button
                        onClick={() => copyToClipboard(`${appOrigin}/${uploadResult.id}`, `${uploadResult.id}-preview`)}
                        className="px-4.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-200 border border-zinc-800 rounded-xl flex items-center justify-center transition cursor-pointer shrink-0"
                      >
                        {copiedId === `${uploadResult.id}-preview` ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4 hover:text-emerald-400 transition" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Delete notice */}
                  {uploadResult.deleteToken && (
                    <div className="bg-zinc-950 p-3.5 border border-zinc-800 rounded-xl flex items-start space-x-2.5">
                      <Lock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs text-zinc-400">
                        <p className="font-semibold text-zinc-300">Jeton de suppression : <code className="font-mono text-amber-400">{uploadResult.deleteToken}</code></p>
                        <p className="leading-relaxed">Conservez ce jeton. Il vous permettra de supprimer le fichier à tout moment depuis l'onglet "Mes Fichiers".</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Quick Info Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-zinc-900">
                <div className="bg-zinc-900/40 border border-zinc-900 rounded-xl p-4 space-y-1.5">
                  <span className="text-xs font-bold font-mono text-emerald-400 uppercase tracking-wider block">01 / TOUT TYPE</span>
                  <p className="text-sm font-semibold text-zinc-100">Images, vidéos, audio, docs</p>
                  <p className="text-xs text-zinc-500 leading-relaxed">Nous acceptons tous les formats standard. Aucune restriction artificielle.</p>
                </div>
                <div className="bg-zinc-900/40 border border-zinc-900 rounded-xl p-4 space-y-1.5">
                  <span className="text-xs font-bold font-mono text-teal-400 uppercase tracking-wider block">02 / MAXIMUM 100MO</span>
                  <p className="text-sm font-semibold text-zinc-100">Fichiers volumineux</p>
                  <p className="text-xs text-zinc-500 leading-relaxed">Une taille généreuse de 100 Mo par fichier vous permet de partager des fichiers lourds sans compression.</p>
                </div>
                <div className="bg-zinc-900/40 border border-zinc-900 rounded-xl p-4 space-y-1.5">
                  <span className="text-xs font-bold font-mono text-sky-400 uppercase tracking-wider block">03 / LIENS DÉDIÉS</span>
                  <p className="text-sm font-semibold text-zinc-100">Format Plagbox-id</p>
                  <p className="text-xs text-zinc-500 leading-relaxed">Liens courts et propres sous la forme <code className="text-zinc-300">plagbox-[6chiffres][2lettres]</code>.</p>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "history" && (
            <motion.div
              key="history"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-zinc-100">Mes Fichiers Hébergés</h2>
                <p className="text-xs text-zinc-500">
                  Liste des fichiers que vous avez téléversés depuis ce navigateur. Stockée localement sur votre appareil.
                </p>
              </div>

              {history.length === 0 ? (
                <div className="text-center py-16 border border-zinc-800 rounded-2xl bg-zinc-900/10 space-y-4">
                  <File className="w-10 h-10 text-zinc-600 mx-auto" />
                  <div className="space-y-1.5">
                    <p className="text-sm font-semibold text-zinc-300">Aucun fichier trouvé</p>
                    <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                      Les fichiers que vous transférez apparaîtront ici pour vous permettre de copier les liens ou de les supprimer à tout moment.
                    </p>
                  </div>
                  <button
                    onClick={() => setActiveTab("upload")}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-semibold rounded-xl text-xs transition cursor-pointer"
                  >
                    <span>Transférer un fichier</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3.5">
                  {history.map((item) => (
                    <div 
                      key={item.id}
                      className="bg-zinc-900 border border-zinc-850/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:border-zinc-800 transition"
                    >
                      <div className="flex items-center space-x-3.5 min-w-0">
                        <div className="p-2.5 bg-zinc-950 rounded-lg border border-zinc-850">
                          {getFileIcon(item.mimeType)}
                        </div>
                        <div className="space-y-0.5 min-w-0">
                          <h4 className="text-xs font-semibold text-zinc-200 truncate pr-4" title={item.originalName}>
                            {item.originalName}
                          </h4>
                          <p className="text-[10px] font-mono text-zinc-400">
                            {formatSize(item.size)} • {item.mimeType}
                          </p>
                        </div>
                      </div>

                      {/* Controls */}
                      <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
                        {/* Direct link */}
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 text-zinc-400 hover:text-emerald-400 bg-zinc-950 hover:bg-zinc-850 border border-zinc-850 rounded-lg transition"
                          title="Ouvrir le lien direct"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                        
                        {/* Preview link */}
                        <a
                          href={`/${item.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-2 text-[10px] font-bold font-mono text-zinc-400 hover:text-sky-400 bg-zinc-950 hover:bg-zinc-850 border border-zinc-850 rounded-lg transition"
                          title="Ouvrir la page de preview"
                        >
                          PAGE APERÇU
                        </a>

                        {/* Copy button */}
                        <button
                          onClick={() => copyToClipboard(item.url, item.id)}
                          className="px-2.5 py-2 text-zinc-400 bg-zinc-950 hover:bg-zinc-850 border border-zinc-850 rounded-lg transition flex items-center space-x-1 cursor-pointer font-mono text-[10px]"
                        >
                          {copiedId === item.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Copié</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copier</span>
                            </>
                          )}
                        </button>

                        {/* Delete button (only if deleteToken is stored) */}
                        {item.deleteToken && (
                          <button
                            onClick={() => handleDeleteFile(item.id, item.deleteToken!)}
                            disabled={deletedId === item.id}
                            className="p-2 text-red-400 hover:text-zinc-100 bg-zinc-950 hover:bg-red-950/40 border border-zinc-850 hover:border-red-500/30 rounded-lg transition cursor-pointer flex items-center justify-center disabled:opacity-40"
                            title="Supprimer définitivement"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {activeTab === "api" && (
            <motion.div
              key="api"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-zinc-100">Documentation API Externe</h2>
                <p className="text-xs text-zinc-500">
                  Plagbox est équipé d'une API publique gratuite et extrêmement simple pour intégrer l'hébergement de fichiers dans vos applications, scripts Bash ou outils tiers (comme ShareX).
                </p>
              </div>

              {/* Endpoint Detail Panel */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="bg-emerald-500 text-zinc-950 font-mono text-[10px] font-bold px-2 py-0.5 rounded-md">POST</span>
                  <code className="text-xs font-mono text-zinc-100 font-semibold">/api/upload</code>
                  <span className="text-zinc-600">•</span>
                  <span className="text-xs text-zinc-400">Héberger un fichier (multipart/form-data)</span>
                </div>

                <p className="text-xs text-zinc-400 leading-relaxed">
                  Envoyez simplement une requête HTTP POST avec le fichier encodé dans le paramètre de formulaire <code className="text-zinc-300">file</code>. La taille limite est strictement de 100 Mo.
                </p>

                {/* API Code Language Selector */}
                <div className="space-y-3">
                  <div className="flex border-b border-zinc-800">
                    <button
                      onClick={() => setApiLang("curl")}
                      className={`px-4 py-2 text-xs font-mono font-semibold tracking-wide border-b-2 transition cursor-pointer ${
                        apiLang === "curl" 
                          ? "border-emerald-500 text-emerald-400" 
                          : "border-transparent text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      cURL / CLI
                    </button>
                    <button
                      onClick={() => setApiLang("javascript")}
                      className={`px-4 py-2 text-xs font-mono font-semibold tracking-wide border-b-2 transition cursor-pointer ${
                        apiLang === "javascript" 
                          ? "border-emerald-500 text-emerald-400" 
                          : "border-transparent text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      JavaScript (Fetch)
                    </button>
                    <button
                      onClick={() => setApiLang("python")}
                      className={`px-4 py-2 text-xs font-mono font-semibold tracking-wide border-b-2 transition cursor-pointer ${
                        apiLang === "python" 
                          ? "border-emerald-500 text-emerald-400" 
                          : "border-transparent text-zinc-500 hover:text-zinc-300"
                      }`}
                    >
                      Python
                    </button>
                  </div>

                  {/* Code Block */}
                  <div className="relative group">
                    <pre className="bg-zinc-950 text-zinc-300 text-xs font-mono p-4 rounded-xl overflow-x-auto border border-zinc-800/80 leading-relaxed">
                      {apiLang === "curl" && `curl -F "file=@chemin/vers/votre_fichier.png" ${appOrigin}/api/upload`}
                      {apiLang === "javascript" && `const fileInput = document.querySelector('input[type="file"]');
const formData = new FormData();
formData.append("file", fileInput.files[0]);

const response = await fetch("${appOrigin}/api/upload", {
  method: "POST",
  body: formData
});

const data = await response.json();
if (data.success) {
  console.log("Fichier disponible sur :", data.url);
  console.log("Jeton de suppression :", data.deleteToken);
}`}
                      {apiLang === "python" && `import requests

url = "${appOrigin}/api/upload"
files = {"file": open("photo.png", "rb")}

response = requests.post(url, files=files)
data = response.json()

if data.get("success"):
    print("URL du fichier :", data["url"])
    print("Token de suppression :", data["deleteToken"])`}
                    </pre>

                    <button
                      onClick={() => {
                        let textToCopy = "";
                        if (apiLang === "curl") textToCopy = `curl -F "file=@chemin/vers/votre_fichier.png" ${appOrigin}/api/upload`;
                        if (apiLang === "javascript") {
                          textToCopy = `const fileInput = document.querySelector('input[type="file"]');\nconst formData = new FormData();\nformData.append("file", fileInput.files[0]);\n\nconst response = await fetch("${appOrigin}/api/upload", {\n  method: "POST",\n  body: formData\n});\n\nconst data = await response.json();\nif (data.success) {\n  console.log("Fichier disponible sur :", data.url);\n  console.log("Jeton de suppression :", data.deleteToken);\n}`;
                        }
                        if (apiLang === "python") {
                          textToCopy = `import requests\n\nurl = "${appOrigin}/api/upload"\nfiles = {"file": open("photo.png", "rb")}\n\nresponse = requests.post(url, files=files)\ndata = response.json()\n\nif data.get("success"):\n    print("URL du fichier :", data["url"])\n    print("Token de suppression :", data["deleteToken"])`;
                        }
                        copyToClipboard(textToCopy, "apiblock");
                      }}
                      className="absolute right-3 top-3 opacity-80 hover:opacity-100 bg-zinc-900 border border-zinc-800 p-1.5 rounded-lg text-zinc-400 hover:text-emerald-400 transition cursor-pointer"
                      title="Copier le snippet"
                    >
                      {copiedId === "apiblock" ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Response Detail */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-zinc-400 font-mono block">Format de Réponse JSON (200 OK) :</span>
                  <pre className="bg-zinc-950 text-emerald-400/90 text-xs font-mono p-4 rounded-xl border border-zinc-800/80 overflow-x-auto">
{`{
  "success": true,
  "url": "${appOrigin}/plagbox-182930ks.png",
  "id": "plagbox-182930ks",
  "filename": "plagbox-182930ks.png",
  "originalName": "mon_image.png",
  "size": 1048576,
  "mimeType": "image/png",
  "deleteToken": "xYz987AbCdEff"
}`}
                  </pre>
                </div>
              </div>

              {/* Delete / Info endpoints */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Delete Doc */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4.5 space-y-3">
                  <div className="flex items-center space-x-2">
                    <span className="bg-red-500/10 text-red-400 border border-red-500/20 font-mono text-[9px] font-bold px-2 py-0.5 rounded">DELETE</span>
                    <code className="text-[11px] font-mono text-zinc-100 font-semibold">/api/file/:id</code>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Supprimer un fichier. Vous devez passer le jeton dans le header <code className="text-zinc-200">x-delete-token</code> ou en paramètre d'URL <code className="text-zinc-200">?token=...</code>.
                  </p>
                  <pre className="bg-zinc-950 p-2.5 text-[10px] font-mono text-zinc-400 rounded-lg border border-zinc-800">
                    curl -X DELETE "{appOrigin}/api/file/plagbox-123456ab?token=mon_token"
                  </pre>
                </div>

                {/* Metadata Doc */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4.5 space-y-3">
                  <div className="flex items-center space-x-2">
                    <span className="bg-sky-500/10 text-sky-400 border border-sky-500/20 font-mono text-[9px] font-bold px-2 py-0.5 rounded">GET</span>
                    <code className="text-[11px] font-mono text-zinc-100 font-semibold">/api/file/:id</code>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Obtenir les métadonnées publiques (nom d'origine, date d'envoi, type MIME, taille) d'un fichier hébergé sans télécharger le contenu.
                  </p>
                  <pre className="bg-zinc-950 p-2.5 text-[10px] font-mono text-zinc-400 rounded-lg border border-zinc-800">
                    curl "{appOrigin}/api/file/plagbox-123456ab"
                  </pre>
                </div>
              </div>

              {/* Direct endpoint link */}
              <div className="text-center">
                <a
                  href="/api/docs"
                  target="_blank"
                  className="inline-flex items-center space-x-1.5 text-xs font-mono text-emerald-400 hover:underline hover:text-emerald-300 transition"
                >
                  <span>Consulter le manifest JSON de l'API</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </motion.div>
          )}

          {activeTab === "stats" && (
            <motion.div
              key="stats"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div className="space-y-1.5">
                <h2 className="text-2xl font-bold tracking-tight text-zinc-100">Statistiques de la Plateforme</h2>
                <p className="text-xs text-zinc-500">
                  Vue en temps réel de l'état d'activité global de l'hébergement de Plagbox.
                </p>
              </div>

              {loadingStats ? (
                <div className="flex flex-col items-center justify-center py-16 space-y-3">
                  <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                  <p className="text-xs text-zinc-500 font-mono">Collecte des statistiques...</p>
                </div>
              ) : stats ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Total Files */}
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex items-center justify-between shadow-lg">
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold font-mono text-emerald-400 uppercase tracking-widest block">MÉDIAS STOCKÉS</span>
                      <span className="text-4xl font-bold font-mono text-zinc-50 tracking-tight">{stats.totalFiles}</span>
                      <p className="text-xs text-zinc-500">Nombre total de transferts actifs</p>
                    </div>
                    <div className="w-12 h-12 bg-emerald-500/5 rounded-xl border border-emerald-500/10 flex items-center justify-center">
                      <Layers className="w-6 h-6 text-emerald-400" />
                    </div>
                  </div>

                  {/* Total Size */}
                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6 flex items-center justify-between shadow-lg">
                    <div className="space-y-1.5">
                      <span className="text-xs font-bold font-mono text-teal-400 uppercase tracking-widest block">TAILLE TOTALE</span>
                      <span className="text-4xl font-bold font-mono text-zinc-50 tracking-tight">{stats.formattedTotalSize}</span>
                      <p className="text-xs text-zinc-500">Volume de stockage utilisé sur le disque</p>
                    </div>
                    <div className="w-12 h-12 bg-teal-500/5 rounded-xl border border-teal-500/10 flex items-center justify-center">
                      <Terminal className="w-6 h-6 text-teal-400" />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-zinc-500 text-sm font-mono bg-zinc-900/40 border border-zinc-800 rounded-xl">
                  Impossible de charger les statistiques du serveur.
                </div>
              )}

              {/* Infrastructure Details */}
              <div className="bg-zinc-900/60 border border-zinc-850 p-5 rounded-2xl space-y-4">
                <h3 className="text-sm font-bold text-zinc-200 tracking-tight uppercase font-mono">Détails de l'infrastructure</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3.5 text-xs leading-relaxed">
                  <div className="flex justify-between py-1.5 border-b border-zinc-800/80">
                    <span className="text-zinc-500">Limitation par fichier</span>
                    <span className="font-semibold text-zinc-300 font-mono">100.00 Mo</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-zinc-800/80">
                    <span className="text-zinc-500">Rétention standard</span>
                    <span className="font-semibold text-zinc-300 font-mono">Indéfinie / Permanente</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-zinc-800/80">
                    <span className="text-zinc-500">Format d'ID</span>
                    <span className="font-semibold text-zinc-300 font-mono">6 chiffres + 2 lettres</span>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-zinc-800/80">
                    <span className="text-zinc-500">API CORS</span>
                    <span className="font-semibold text-emerald-400 font-mono">Activé (*)</span>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 bg-zinc-950 py-6 text-center text-xs text-zinc-600">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="font-mono">
            PLAGBOX © 2026 • Code source libre inspiré de Catbox.moe
          </p>
          <div className="flex items-center space-x-4">
            <a href="/api/docs" target="_blank" className="hover:text-zinc-300 transition flex items-center space-x-1 font-semibold">
              <BookOpen className="w-3.5 h-3.5" />
              <span>API Externe</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
