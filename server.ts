import express from "express";
import http from "http";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

import { handleAuthRequest } from "./server/controllers/authController.js";
import { handleTasksRequest } from "./server/controllers/tasksController.js";
import { handleOperationLogsRequest } from "./server/controllers/operationLogsController.js";
import { handlePokemonStateRequest } from "./server/controllers/pokemonStateController.js";
import { handleOpenTasksRequest, handleOpenTokensRequest } from "./server/controllers/openApiController.js";
import { 
  handleJevEvaluate, 
  handleJevOrganize,
  handleJevLogs, 
  handleJevTagLedger 
} from "./server/controllers/jevController.js";
import { handleSpeechTranscribe } from "./server/controllers/speechController.js";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
  const httpServer = http.createServer(app);

  app.use(express.json({ limit: "10mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: Date.now() });
  });

  // User Authentication Endpoints
  app.all("/api/auth", handleAuthRequest);

  // Cloud Tasks Persistence API
  app.all("/api/tasks", handleTasksRequest);

  // Cloud Operation Logs Persistence API
  app.all("/api/operation-logs", handleOperationLogsRequest);

  // Cloud Pokémon Unlock & Progression Persistence API
  app.all("/api/pokemon-state", handlePokemonStateRequest);

  // External Open API (Tasks & Companion Status + Personal API Key Management)
  app.all("/api/open/tasks", handleOpenTasksRequest);
  app.all("/api/open/tokens", handleOpenTokensRequest);

  // Jev Task Evaluation Endpoint
  app.post("/api/jev/evaluate", handleJevEvaluate);

  // Jev Single-Shot Batch AI Organize Endpoint
  app.post("/api/jev/organize", handleJevOrganize);

  // Speech Audio Transcription Fallback API (for mobile/Edge browsers without Web Speech cloud)
  app.post("/api/speech/transcribe", handleSpeechTranscribe);

  // Jev Tag Ledger API
  app.get("/api/jev/tagledger", handleJevTagLedger);

  // Jev Log File API (Strictly 404 in production per security policy)
  app.get("/api/jev/logs", handleJevLogs);

  // Vite middleware for development vs static in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer }
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
