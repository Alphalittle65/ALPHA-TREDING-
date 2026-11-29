// Minimal, safe preload. No Node APIs exposed to the renderer.
const { contextBridge } = require("electron");
contextBridge.exposeInMainWorld("alphaDesktop", {
  platform: process.platform,
  version: "0.1.0",
  isDesktop: true,
});