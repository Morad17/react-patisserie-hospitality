import { prisma } from "./db.js";
import express from "express";
import path from "node:path";

const clientDist = path.resolve(import.meta.dirname, "../../client/dist");

export const app = express();

app.use(express.json());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/venues", async (_req, res) => {
  const venues = await prisma.venue.findMany({ orderBy: { name: "asc" } });
  res.json(venues);
});

//Check for client errors
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

app.use(express.static(clientDist));

app.get("/{*splat}", (_req, res) => {
  res.sendFile(path.join(clientDist, "index.html"));
});
