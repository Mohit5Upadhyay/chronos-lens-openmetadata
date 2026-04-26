import React from "react";
import { createRoot } from "react-dom/client";
import { ChronosContextDashboard } from "./components/ChronosContextDashboard.tsx";
import { TableContextPayload } from "./types";
import "./styles/main.css";

declare global {
  interface Window {
    __CHRONOS_CONTEXT__?: TableContextPayload;
  }
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("Chronos-Lens webview root element not found.");
}

createRoot(root).render(
  <React.StrictMode>
    <ChronosContextDashboard context={window.__CHRONOS_CONTEXT__} />
  </React.StrictMode>
);
