import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AnimalMatchGame from "./AnimalMatchGame";
import "./index.css";
import "./victory.css";
import "./house.css";
import "./meadow.css";

import { registerPlushTiles } from "./game/plushTiles";
import { warmPlushPop } from "./game/plushPop";

registerPlushTiles(import.meta.glob<string>("./board-art/*.webp", { eager:true, query:"?url", import:"default" }));

if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  if (typeof requestIdleCallback === "function") requestIdleCallback(warmPlushPop,{timeout:800});
  else setTimeout(warmPlushPop,160);
}

const root = document.getElementById("root");
if (!root) {
  throw new Error("找不到 #root 节点");
}

createRoot(root).render(
  <StrictMode>
    <AnimalMatchGame />
  </StrictMode>,
);
