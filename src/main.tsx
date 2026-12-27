import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AnimalMatchGame from "./AnimalMatchGame";
import "./index.css";
import "./victory.css";
import "./house.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("找不到 #root 节点");
}

createRoot(root).render(
  <StrictMode>
    <AnimalMatchGame />
  </StrictMode>,
);
