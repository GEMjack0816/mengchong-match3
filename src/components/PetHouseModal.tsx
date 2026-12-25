import { useMemo, useState } from "react";
import type { CSSProperties } from "react";
import {
  ACCESSORY_META,
  EXPRESSION_META,
  FURNITURE,
  PET_LINES,
  RARE_PETS,
  applyPetXp,
  evaluateRareUnlocks,
  xpToNext,
} from "../game/petHouseData";
import type { AccessoryId, ExpressionId, FurnitureId, PetHouseState, RarePetId } from "../game/types";
import { PALETTES } from "../game/types";
import { AnimalAvatar, RareAvatar } from "./AnimalAvatar";

interface Props {
  house: PetHouseState;
  stars: number;
  onClose: () => void;
  onChange: (next: PetHouseState) => void;
  onFeedSound: (t: number) => void;
}

export function PetHouseModal({ house, stars, onClose, onChange, onFeedSound }: Props) {
  const [tab, setTab] = useState<"pets" | "shop" | "book">("pets");
  const [selected, setSelected] = useState(0);
  const [bubble, setBubble] = useState("");
  const pet = house.pets[selected];
  const progress = xpToNext(pet.level, pet.xp);
  const line = PET_LINES[selected][Math.min(PET_LINES[selected].length - 1, pet.level - 1)];

  const placed = useMemo(() => new Set(house.placedFurniture), [house.placedFurniture]);

  const feed = (): void => {
    if (house.fish <= 0) {
      setBubble("小鱼干不够啦，去闯关收集吧～");
      return;
    }
    const pets = house.pets.map((p, i) => (i === selected ? applyPetXp(p, 18).pet : p));
    const next = { ...house, fish: house.fish - 1, pets, rarePets: evaluateRareUnlocks({ ...house, pets }, stars) };
    onChange(next);
    onFeedSound(selected);
    setBubble("啊呜～亲密度上升啦！");
  };

  const wear = (id: AccessoryId): void => {
    if (!pet.unlockedAccessories.includes(id)) return;
    const pets = house.pets.map((p, i) => (i === selected ? { ...p, worn: id } : p));
    onChange({ ...house, pets });
  };

  const setExpression = (id: ExpressionId): void => {
    if (!pet.unlockedExpressions.includes(id)) return;
    const pets = house.pets.map((p, i) => (i === selected ? { ...p, expression: id } : p));
    onChange({ ...house, pets });
  };

  const buyFurniture = (id: FurnitureId, price: number): void => {
    if (house.ownedFurniture.includes(id) || house.coins < price) return;
    onChange({
      ...house,
      coins: house.coins - price,
      ownedFurniture: [...house.ownedFurniture, id],
      placedFurniture: [...house.placedFurniture, id],
    });
  };

  const togglePlace = (id: FurnitureId): void => {
    if (!house.ownedFurniture.includes(id)) return;
    const placedFurniture = house.placedFurniture.includes(id)
      ? house.placedFurniture.filter((x) => x !== id)
      : [...house.placedFurniture, id];
    onChange({ ...house, placedFurniture });
  };

  const buyRare = (id: RarePetId): void => {
    if (id !== "honeyPudding" || house.rarePets.includes(id) || house.coins < 800) return;
    onChange({ ...house, coins: house.coins - 800, rarePets: [...house.rarePets, id] });
  };

  const tapPet = (i: number): void => {
    setSelected(i);
    setBubble(PET_LINES[i][Math.min(4, house.pets[i].level - 1)]);
    onFeedSound(i);
  };

  const overlay: CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(90,58,72,0.28)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 40,
    padding: "12px 8px calc(12px + env(safe-area-inset-bottom))",
  };

  return (
    <div style={overlay} role="dialog" aria-label="萌宠小屋" data-testid="pet-house">
      <div className="house-sheet">
        <div className="house-head">
          <div>
            <div className="house-title">🐾 萌宠小屋</div>
            <div className="house-wallet">
              🐟 {house.fish}　🪙 {house.coins}　⭐ {stars}
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭小屋">
            ×
          </button>
        </div>

        <div className="house-scene" data-testid="pet-house-scene">
          {placed.has("starCurtain") && <div className="furn curtain">⭐⭐⭐</div>}
          {placed.has("cloudLamp") && <div className="furn lamp">☁️</div>}
          {placed.has("strawberryRug") && <div className="furn rug" />}
          {placed.has("creamBed") && <div className="furn bed">🛏️</div>}
          {placed.has("dessertTable") && <div className="furn table">🧁</div>}
          {placed.has("matchaPlant") && <div className="furn plant">🪴</div>}
          {placed.has("honeyShelf") && <div className="furn shelf">🍯</div>}
          {placed.has("pawCushion") && <div className="furn cushion">🐾</div>}
          <div className="house-pets">
            {house.pets.map((p, i) => (
              <button key={PALETTES[i].name} type="button" className={"house-pet" + (selected === i ? " on" : "")} onClick={() => tapPet(i)}>
                <AnimalAvatar t={i} size={52} accessory={p.worn} />
                <span>{PALETTES[i].name}</span>
              </button>
            ))}
            {house.rarePets.map((id) => (
              <button
                key={id}
                type="button"
                className="house-pet"
                onClick={() => {
                  setBubble(RARE_PETS.find((r) => r.id === id)?.desc ?? "稀有萌宠来陪你啦");
                  onFeedSound(1);
                }}
              >
                <RareAvatar id={id} size={52} />
                <span>{RARE_PETS.find((r) => r.id === id)?.name}</span>
              </button>
            ))}
          </div>
          {bubble && <div className="house-bubble">{bubble}</div>}
        </div>

        <div className="house-tabs">
          <button type="button" className={tab === "pets" ? "on" : ""} onClick={() => setTab("pets")}>
            萌宠
          </button>
          <button type="button" className={tab === "shop" ? "on" : ""} onClick={() => setTab("shop")}>
            家具
          </button>
          <button type="button" className={tab === "book" ? "on" : ""} onClick={() => setTab("book")}>
            图鉴
          </button>
        </div>

        {tab === "pets" && (
          <div className="house-panel">
            <div className="house-pet-name">
              {PALETTES[selected].name} · Lv.{pet.level}
            </div>
            <div className="xp-bar">
              <div style={{ width: `${Math.min(100, (progress.cur / progress.need) * 100)}%` }} />
            </div>
            <div className="muted">{line}</div>
            <button type="button" className="primary-btn" onClick={feed} data-testid="feed-pet">
              🐟 投喂小鱼干
            </button>
            <div className="chip-row">
              {(["none", "bow", "scarf", "strawberry", "sunglasses", "crown"] as AccessoryId[]).map((id) => {
                const locked = !pet.unlockedAccessories.includes(id);
                const label = id === "none" ? "原装" : ACCESSORY_META[id].name;
                return (
                  <button key={id} type="button" className={"chip" + (pet.worn === id ? " on" : "")} disabled={locked} onClick={() => wear(id)}>
                    {locked ? "🔒" : ""}
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="chip-row">
              {(Object.keys(EXPRESSION_META) as ExpressionId[]).map((id) => {
                const locked = !pet.unlockedExpressions.includes(id);
                return (
                  <button key={id} type="button" className={"chip" + (pet.expression === id ? " on" : "")} disabled={locked} onClick={() => setExpression(id)}>
                    {EXPRESSION_META[id].name}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {tab === "shop" && (
          <div className="house-panel shop-grid">
            {FURNITURE.map((f) => {
              const owned = house.ownedFurniture.includes(f.id);
              const on = house.placedFurniture.includes(f.id);
              return (
                <div key={f.id} className="shop-card">
                  <div className="shop-emoji">{f.emoji}</div>
                  <div className="shop-name">{f.name}</div>
                  <div className="muted">{f.desc}</div>
                  {owned ? (
                    <button type="button" className="chip on" onClick={() => togglePlace(f.id)}>
                      {on ? "收起" : "摆放"}
                    </button>
                  ) : (
                    <button type="button" className="chip" onClick={() => buyFurniture(f.id, f.price)} data-testid={"buy-" + f.id}>
                      🪙 {f.price}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "book" && (
          <div className="house-panel shop-grid">
            {RARE_PETS.map((r) => {
              const owned = house.rarePets.includes(r.id);
              return (
                <div key={r.id} className="shop-card">
                  <RareAvatar id={r.id} size={48} />
                  <div className="shop-name">{r.name}</div>
                  <div className="muted">{owned ? r.desc : r.hint}</div>
                  {r.id === "honeyPudding" && !owned && (
                    <button type="button" className="chip" onClick={() => buyRare(r.id)}>
                      邀请 🪙800
                    </button>
                  )}
                  {owned && <div className="ok-tag">已入住</div>}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
