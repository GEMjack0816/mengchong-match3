import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import {
  ACCESSORY_META,
  ACTION_LINES,
  EXPRESSION_META,
  FURNITURE,
  PET_LINES,
  RARE_PETS,
  DEFAULT_FURNITURE_POS,
  ROOM_THEMES,
  addShard,
  applyPetXp,
  evaluateRareUnlocks,
  feedForecast,
  furniturePosOf,
  isOutfitUnlocked,
  xpToNext,
} from "../game/petHouseData";
import { captureHousePng, downloadPng } from "../game/houseCapture";
import { groundHouseFurniture, snapFurniturePos } from "../game/furnitureLayout";
import { roomLookOf } from "../game/roomLook";
import type { AccessoryId, DayPeriod, ExpressionId, FurnitureId, PetAction, PetHouseState, RarePetId, RoomThemeId } from "../game/types";
import { FEED_XP, ITEM_META, ITEM_PRICES, PALETTES, SHARD_NEED, dayPeriodOf, growthLabel, growthStage } from "../game/types";
import type { ItemId } from "../game/types";
import { AnimalAvatar, RareAvatar } from "./AnimalAvatar";
import { CornerPlantArt, CurtainArt, FrameArt, FurnitureArt } from "./HouseFurniture";
import { CoinIcon, FishIcon, WalletAmount } from "./Icons";

interface Props {
  house: PetHouseState;
  stars: number;
  onClose: () => void;
  onChange: (next: PetHouseState) => void;
  onFeedSound: (t: number) => void;
  onHatchSound: () => void;
}

type Pose = "idle" | "walk" | "rest" | "roll" | "stretch" | "nuzzle" | "sleep" | "chase";

interface LivePet {
  id: number;
  x: number;
  y: number;
  pose: Pose;
  hidden: boolean;
}

const PERIODS: { id: DayPeriod; label: string }[] = [
  { id: "dawn", label: "清晨" },
  { id: "day", label: "白天" },
  { id: "dusk", label: "黄昏" },
  { id: "night", label: "夜晚" },
];

export function PetHouseModal({ house, stars, onClose, onChange, onFeedSound, onHatchSound }: Props) {
  const [tab, setTab] = useState<"pets" | "shop" | "book">("pets");
  const [selected, setSelected] = useState(0);
  const [bubble, setBubble] = useState("");
  const [mood, setMood] = useState<PetAction | "idle">("idle");
  const [dragging, setDragging] = useState<FurnitureId | null>(null);
  const [pickedFurn, setPickedFurn] = useState<FurnitureId | null>(null);
  const [hatching, setHatching] = useState<RarePetId | null>(null);
  const [period, setPeriod] = useState<DayPeriod>(dayPeriodOf());
  const [followClock, setFollowClock] = useState(true);
  const [zzz, setZzz] = useState(false);
  const [hearts, setHearts] = useState(false);
  const [shot, setShot] = useState("");
  const [lives, setLives] = useState<LivePet[]>(() =>
    house.pets.map((_, i) => ({ id: i, x: 18 + i * 12, y: 68 + (i % 2) * 8, pose: "idle", hidden: false })),
  );
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const houseRef = useRef(house);
  houseRef.current = house;
  const draggingRef = useRef<FurnitureId | null>(null);
  const pet = house.pets[selected];
  const progress = xpToNext(pet.level, pet.xp);
  const line = PET_LINES[selected][Math.min(PET_LINES[selected].length - 1, pet.level - 1)];
  const stage = growthStage(pet.level);
  const forecast = feedForecast(pet);

  useEffect(() => {
    if (!followClock) return;
    const tick = (): void => setPeriod(dayPeriodOf());
    tick();
    const id = window.setInterval(tick, 30000);
    return () => window.clearInterval(id);
  }, [followClock]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setLives((prev) => {
        const next = prev.map((p) => {
          if (p.hidden) return p;
          const roll = Math.random();
          if (roll > 0.88) return { ...p, pose: "stretch" as Pose };
          if (roll > 0.78) return { ...p, pose: "rest" as Pose };
          if (roll > 0.7) return { ...p, pose: "roll" as Pose };
          const nx = Math.max(10, Math.min(88, p.x + (Math.random() - 0.5) * 16));
          const ny = Math.max(52, Math.min(86, p.y + (Math.random() - 0.5) * 10));
          return { ...p, x: nx, y: ny, pose: "walk" as Pose, hidden: false };
        });
        if (Math.random() > 0.55 && next.length >= 2) {
          const a = Math.floor(Math.random() * next.length);
          let b = Math.floor(Math.random() * next.length);
          if (b === a) b = (a + 1) % next.length;
          const social = Math.random();
          if (social > 0.66) {
            next[a] = { ...next[a], pose: "chase", x: next[b].x - 8, y: next[b].y };
            next[b] = { ...next[b], pose: "chase" };
            setHearts(false);
            setZzz(false);
          } else if (social > 0.33) {
            const mx = (next[a].x + next[b].x) / 2;
            const my = (next[a].y + next[b].y) / 2;
            next[a] = { ...next[a], x: mx - 5, y: my, pose: "nuzzle" };
            next[b] = { ...next[b], x: mx + 5, y: my, pose: "nuzzle" };
            setHearts(true);
            setZzz(false);
          } else {
            next[a] = { ...next[a], x: 42, y: 74, pose: "sleep" };
            next[b] = { ...next[b], x: 52, y: 74, pose: "sleep" };
            setZzz(true);
            setHearts(false);
          }
        }
        return next;
      });
    }, 1800);
    return () => window.clearInterval(id);
  }, []);

  const feed = (): void => {
    if (house.fish <= 0) {
      setBubble("小鱼干不够啦，去闯关收集吧～");
      return;
    }
    const pets = house.pets.map((p, i) => (i === selected ? applyPetXp(p, FEED_XP).pet : p));
    const next = { ...house, fish: house.fish - 1, pets, rarePets: evaluateRareUnlocks({ ...house, pets }, stars) };
    onChange(next);
    onFeedSound(selected);
    setMood("pet");
    setBubble("啊呜～亲密度上升啦！");
  };

  const wear = (id: AccessoryId): void => {
    if (!isOutfitUnlocked(house, selected, id)) return;
    const pets = house.pets.map((p, i) => (i === selected ? { ...p, worn: id } : p));
    onChange({ ...house, pets });
  };

  const setExpression = (id: ExpressionId): void => {
    if (!pet.unlockedExpressions.includes(id)) return;
    const pets = house.pets.map((p, i) => (i === selected ? { ...p, expression: id } : p));
    onChange({ ...house, pets });
  };

  const occupyOthers = (id: FurnitureId, placed: FurnitureId[], posMap: PetHouseState["furniturePos"]) => {
    const occupied: PetHouseState["furniturePos"] = {};
    for (const other of placed) {
      if (other === id) continue;
      occupied[other] = furniturePosOf({ ...house, furniturePos: posMap }, other);
    }
    return occupied;
  };

  const buyFurniture = (id: FurnitureId, price: number): void => {
    if (house.ownedFurniture.includes(id) || house.coins < price) return;
    const placedFurniture = [...house.placedFurniture, id];
    const preferred = furniturePosOf(house, id);
    const snapped = snapFurniturePos(id, preferred, occupyOthers(id, placedFurniture, house.furniturePos));
    onChange({
      ...house,
      coins: house.coins - price,
      ownedFurniture: [...house.ownedFurniture, id],
      placedFurniture,
      furniturePos: { ...house.furniturePos, [id]: snapped },
    });
  };

  const togglePlace = (id: FurnitureId): void => {
    if (!house.ownedFurniture.includes(id)) return;
    const placing = !house.placedFurniture.includes(id);
    const placedFurniture = placing ? [...house.placedFurniture, id] : house.placedFurniture.filter((x) => x !== id);
    const furniturePos = { ...house.furniturePos };
    if (placing) {
      furniturePos[id] = snapFurniturePos(id, furniturePosOf(house, id), occupyOthers(id, placedFurniture, furniturePos));
    }
    onChange({ ...house, placedFurniture, furniturePos });
  };

  const buyItem = (id: ItemId): void => {
    const price = ITEM_PRICES[id];
    if (house.coins < price) {
      setBubble("金币不够，先去闯关收集吧～");
      return;
    }
    onChange({
      ...house,
      coins: house.coins - price,
      items: { ...house.items, [id]: house.items[id] + 1 },
    });
    setBubble("买到" + ITEM_META[id].name + "啦！");
  };

  const buyRare = (id: RarePetId): void => {
    if (id !== "honeyPudding" || house.rarePets.includes(id) || house.coins < 800) return;
    onChange({ ...house, coins: house.coins - 800, rarePets: [...house.rarePets, id] });
  };

  const buyShard = (id: RarePetId): void => {
    if (house.rarePets.includes(id) || house.eggs.includes(id)) return;
    if (house.coins < 40 && house.fish < 3) return;
    const useFish = house.fish >= 3;
    const next = addShard(
      {
        ...house,
        fish: useFish ? house.fish - 3 : house.fish,
        coins: useFish ? house.coins : house.coins - 40,
      },
      id,
      1,
    );
    onChange(next);
    setBubble("获得 1 枚" + (RARE_PETS.find((r) => r.id === id)?.name ?? "") + "碎片！");
  };

  const hatch = (id: RarePetId): void => {
    if (!house.eggs.includes(id) || house.rarePets.includes(id)) return;
    setHatching(id);
    onHatchSound();
    window.setTimeout(() => {
      onChange({
        ...house,
        eggs: house.eggs.filter((x) => x !== id),
        rarePets: [...house.rarePets, id],
      });
      setHatching(null);
      setBubble((RARE_PETS.find((r) => r.id === id)?.name ?? "稀有萌宠") + "破壳入住啦！");
    }, 1400);
  };

  const tapPet = (i: number): void => {
    setSelected(i);
    setMood("idle");
    setBubble(PET_LINES[i][Math.min(4, house.pets[i].level - 1)]);
    onFeedSound(i);
    setLives((prev) => {
      const other = prev.find((p) => p.id !== i);
      if (!other) return prev;
      return prev.map((p) => {
        if (p.id === i) return { ...p, pose: "nuzzle", x: other.x - 6 };
        if (p.id === other.id) return { ...p, pose: "nuzzle" };
        return p;
      });
    });
    setHearts(true);
  };

  const act = (action: PetAction): void => {
    setMood(action);
    const lines = ACTION_LINES[action];
    setBubble(lines[Math.floor(Math.random() * lines.length)]);
    onFeedSound(selected);
    if (action === "sleep") {
      setZzz(true);
      setLives((prev) => prev.map((p) => (p.id === selected ? { ...p, pose: "sleep" } : p)));
    }
    if (action === "chase") {
      setLives((prev) => prev.map((p) => ({ ...p, pose: "chase", hidden: false })));
    }
    if (action === "cute") {
      setLives((prev) => prev.map((p) => (p.id === selected ? { ...p, pose: "roll" } : p)));
    }
    if (action === "pet") {
      setLives((prev) => prev.map((p) => (p.id === selected ? { ...p, pose: "stretch" } : p)));
    }
  };

  const setTheme = (id: RoomThemeId): void => {
    onChange({ ...house, roomTheme: id });
  };

  const resetLayout = (): void => {
    onChange({ ...house, furniturePos: groundHouseFurniture(house.placedFurniture, { ...DEFAULT_FURNITURE_POS }, DEFAULT_FURNITURE_POS) });
    setPickedFurn(null);
  };

  const rotatePicked = (): void => {
    if (!pickedFurn) return;
    const pos = furniturePosOf(house, pickedFurn);
    const rot = ((pos.rot ?? 0) + 1) % 4;
    const flip = rot === 0 ? !pos.flip : pos.flip;
    onChange({
      ...house,
      furniturePos: { ...house.furniturePos, [pickedFurn]: { ...pos, rot, flip } },
    });
  };

  const storePicked = (): void => {
    if (!pickedFurn) return;
    onChange({ ...house, placedFurniture: house.placedFurniture.filter((x) => x !== pickedFurn) });
    setPickedFurn(null);
  };

  const interact = (kind: string): void => {
    if (kind === "window") {
      setBubble(period === "night" ? "窗外星星一闪一闪～" : "窗外云朵慢慢飘过～");
      return;
    }
    if (kind === "sofa") {
      setSelected(1);
      setMood("sleep");
      setLives((prev) => prev.map((p) => (p.id === 1 ? { ...p, x: 30, y: 56, pose: "rest", hidden: false } : p)));
      setBubble("小猫跳上软软的坐垫蜷成一团～");
      return;
    }
    if (kind === "bed") {
      setSelected(0);
      setMood("sleep");
      setZzz(true);
      setLives((prev) => prev.map((p) => (p.id === 0 ? { ...p, x: 16, y: 76, pose: "sleep", hidden: true } : p)));
      setBubble("小兔钻进暖暖的小窝，只露出长耳朵～");
      window.setTimeout(() => {
        setLives((prev) => prev.map((p) => (p.id === 0 ? { ...p, hidden: false, pose: "idle" } : p)));
        setZzz(false);
      }, 2200);
      return;
    }
    if (kind === "toy") {
      act("chase");
      setBubble("大家在软地毯上追着跑！");
      return;
    }
    setBubble("家具软软的，摸起来好舒服～");
  };

  const moveFurn = (id: FurnitureId, clientX: number, clientY: number): void => {
    const scene = sceneRef.current;
    if (!scene) return;
    const rect = scene.getBoundingClientRect();
    const x = Math.max(6, Math.min(94, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((clientY - rect.top) / rect.height) * 100));
    const current = houseRef.current;
    const prev = furniturePosOf(current, id);
    onChange({
      ...current,
      furniturePos: { ...current.furniturePos, [id]: { ...prev, x, y } },
    });
  };

  const onFurnDown = (id: FurnitureId, e: PointerEvent<HTMLButtonElement>): void => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = { x: e.clientX, y: e.clientY };
    draggingRef.current = id;
    setDragging(id);
  };

  const onFurnMove = (id: FurnitureId, e: PointerEvent<HTMLButtonElement>): void => {
    if (draggingRef.current !== id) return;
    if (!dragStart.current) return;
    if (Math.hypot(e.clientX - dragStart.current.x, e.clientY - dragStart.current.y) < 4) return;
    moveFurn(id, e.clientX, e.clientY);
  };

  const onFurnUp = (id: FurnitureId, e: PointerEvent<HTMLButtonElement>): void => {
    const start = dragStart.current;
    draggingRef.current = null;
    setDragging(null);
    dragStart.current = null;
    if (!start) return;
    const current = houseRef.current;
    const snapped = snapFurniturePos(id, furniturePosOf(current, id), occupyOthers(id, current.placedFurniture, current.furniturePos));
    onChange({
      ...current,
      furniturePos: { ...current.furniturePos, [id]: snapped },
    });
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) {
      setPickedFurn(id);
      interact("furn");
    }
  };

  const saveShot = async (): Promise<void> => {
    const scene = sceneRef.current;
    if (!scene) return;
    try {
      const url = await captureHousePng(scene, { theme: house.roomTheme, period });
      setShot(url);
      downloadPng(url, "mengchong-house.png");
      (window as unknown as { __MC_LAST_SHOT?: string }).__MC_LAST_SHOT = url;
      setBubble("合影保存好啦，可以分享给朋友～");
    } catch {
      setBubble("合影还没准备好，再试一次吧");
    }
  };

  const overlay: CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(70, 62, 88, 0.28)",
    display: "flex",
    alignItems: "flex-end",
    justifyContent: "center",
    zIndex: 40,
    padding: "12px 8px calc(12px + env(safe-area-inset-bottom))",
  };

  const wearables: AccessoryId[] = ["none", "bow", "scarf", "strawberry", "sunglasses", "crown", ...house.dailyOutfits];

  return (
    <div style={overlay} role="dialog" aria-label="萌宠小屋" data-testid="pet-house">
      <div className="house-sheet">
        <div className="house-head">
          <div>
            <div className="house-title">萌宠小屋</div>
            <div className="house-wallet">
              <WalletAmount fish={house.fish} coins={house.coins} stars={stars} />
            </div>
          </div>
          <div className="top-actions">
            <button type="button" className="chip" onClick={() => void saveShot()} data-testid="save-house-shot">
              📸 保存合影
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭小屋">
              ×
            </button>
          </div>
        </div>

        <div className="theme-row" data-testid="theme-row">
          {ROOM_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={"chip" + (house.roomTheme === t.id ? " on" : "")}
              onClick={() => setTheme(t.id)}
              data-testid={"theme-" + t.id}
            >
              {t.icon} {t.name}
            </button>
          ))}
        </div>

        <div
          ref={sceneRef}
          className={"house-scene room25 theme-" + house.roomTheme + " period-" + period + (mood === "chase" ? " chasing" : "")}
          data-testid="pet-house-scene"
          data-period={period}
          data-theme={house.roomTheme}
          style={{ background: roomLookOf(house.roomTheme).wallCss }}
        >
          <div className="wallpaper" />
          <div className="room-wall" />
          <div className="room-floor" />
          <div className="room-light" data-testid="room-light" />
          <div className="wall-frames">
            <FrameArt />
          </div>
          <div className="room-plants" data-testid="corner-plant">
            <CornerPlantArt />
          </div>
          <div className="room-curtains">
            <CurtainArt />
          </div>
          <button type="button" className="room-window" data-testid="room-window" onClick={() => interact("window")} aria-label="窗户">
            <FurnitureArt id="window" />
          </button>
          <button type="button" className="room-sofa" data-testid="room-sofa" onClick={() => interact("sofa")} aria-label="沙发">
            <FurnitureArt id="sofa" />
          </button>
          <button type="button" className="room-bed" data-testid="room-bed" onClick={() => interact("bed")} aria-label="宠物窝">
            <FurnitureArt id="bed" />
          </button>
          <button type="button" className="room-rug" data-testid="room-rug" onClick={() => interact("toy")} aria-label="地毯">
            <FurnitureArt id="rug" />
          </button>
          <button
            type="button"
            className="period-chip"
            data-testid="period-chip"
            onClick={() => {
              const idx = PERIODS.findIndex((p) => p.id === period);
              const next = PERIODS[(idx + 1) % PERIODS.length];
              setFollowClock(false);
              setPeriod(next.id);
            }}
          >
            {PERIODS.find((p) => p.id === period)?.label}
            {followClock ? " · 实时" : " · 预览"}
          </button>
          {house.placedFurniture.map((id) => {
            const pos = furniturePosOf(house, id);
            const rot = (pos.rot ?? 0) * 90;
            const flip = pos.flip ? -1 : 1;
            return (
              <button
                key={id}
                type="button"
                className={"furn-drag" + (dragging === id ? " lifted" : "")}
                style={{ left: pos.x + "%", top: pos.y + "%", transform: "rotate(" + rot + "deg) scaleX(" + flip + ") perspective(420px) rotateX(8deg)" }}
                data-floor="1"
                onPointerDown={(e) => onFurnDown(id, e)}
                onPointerMove={(e) => onFurnMove(id, e)}
                onPointerUp={(e) => onFurnUp(id, e)}
                onPointerCancel={(e) => onFurnUp(id, e)}
                data-testid={"furn-" + id}
                data-rot={pos.rot ?? 0}
                aria-label={FURNITURE.find((f) => f.id === id)?.name}
              >
                <FurnitureArt id={id} />
              </button>
            );
          })}
          {lives.map((lp) => {
            const p = house.pets[lp.id];
            const avatarMood = lp.pose === "sleep" || lp.pose === "rest" ? "sleep" : lp.pose === "chase" ? "chase" : selected === lp.id ? mood : "idle";
            return (
              <button
                key={lp.id}
                type="button"
                className={
                  "live-pet stage-" +
                  growthStage(p.level) +
                  (selected === lp.id ? " on" : "") +
                  " pose-" +
                  lp.pose
                }
                style={{ left: lp.x + "%", top: lp.y + "%" }}
                onClick={() => tapPet(lp.id)}
                data-testid={"live-pet-" + lp.id}
                data-pose={lp.pose}
              >
                {lp.hidden ? (
                  <span className="peek-ears" data-testid="rabbit-peek">
                    <AnimalAvatar t={0} size={28} accessory={p.worn} level={p.level} />
                  </span>
                ) : (
                  <AnimalAvatar t={lp.id} size={lp.id === selected ? 54 : 46} accessory={p.worn} level={p.level} mood={avatarMood} />
                )}
              </button>
            );
          })}
          {house.rarePets.map((id, i) => (
            <button
              key={id}
              type="button"
              className="live-pet rare"
              style={{ left: 70 + (i % 2) * 10 + "%", top: 62 + i * 6 + "%" }}
              onClick={() => {
                setBubble(RARE_PETS.find((r) => r.id === id)?.desc ?? "稀有萌宠来陪你啦");
                onFeedSound(1);
              }}
            >
              <RareAvatar id={id} size={42} />
            </button>
          ))}
          {mood === "chase" && <div className="chase-toy" aria-hidden />}
          {zzz && (
            <div className="zzz-float social-zzz" data-testid="social-zzz">
              Zzz
            </div>
          )}
          {hearts && (
            <div className="heart-pop" data-testid="social-hearts" style={{ left: "46%", top: "58%" }}>
              ♥ ♥
            </div>
          )}
          {bubble && <div className="house-bubble">{bubble}</div>}
          {pickedFurn && (
            <div className="furn-toolbar" data-testid="furn-toolbar">
              <button type="button" className="chip" onClick={rotatePicked} data-testid="furn-rotate">
                🔄 旋转
              </button>
              <button type="button" className="chip" onClick={storePicked} data-testid="furn-store">
                📦 收纳
              </button>
            </div>
          )}
          {shot && <img className="shot-preview" src={shot} alt="小屋合影预览" data-testid="house-shot-preview" />}
          {hatching && (
            <div className="hatch-overlay" data-testid="hatch-anim">
              <div className="hatch-egg">🥚</div>
              <div>闪光摇晃，破壳出场！</div>
            </div>
          )}
        </div>

        <div className="house-actions">
          <button type="button" className="chip" onClick={() => act("pet")} data-testid="act-pet">
            摸头
          </button>
          <button type="button" className="chip" onClick={() => act("cute")} data-testid="act-cute">
            撒娇
          </button>
          <button type="button" className="chip" onClick={() => act("sleep")} data-testid="act-sleep">
            睡觉
          </button>
          <button type="button" className="chip" onClick={() => act("chase")} data-testid="act-chase">
            追逐
          </button>
          <button type="button" className="chip" onClick={resetLayout} data-testid="reset-layout">
            重置排版
          </button>
        </div>

        <div className="house-tabs">
          <button type="button" className={tab === "pets" ? "on" : ""} onClick={() => setTab("pets")}>
            萌宠
          </button>
          <button type="button" className={tab === "shop" ? "on" : ""} onClick={() => setTab("shop")}>
            家具仓库
          </button>
          <button type="button" className={tab === "book" ? "on" : ""} onClick={() => setTab("book")}>
            图鉴
          </button>
        </div>

        {tab === "pets" && (
          <div className="house-panel">
            <div className="house-pet-name">
              {PALETTES[selected].name} · Lv.{pet.level} · {growthLabel(stage)}
            </div>
            <div className="xp-bar">
              <div style={{ width: `${Math.min(100, (progress.cur / progress.need) * 100)}%` }} />
            </div>
            <div className="muted">{line}</div>
            <div className="feed-forecast" data-testid="feed-forecast">
              {forecast}
            </div>
            <button type="button" className="primary-btn" onClick={feed} data-testid="feed-pet">
              <FishIcon size={16} /> 投喂小鱼干
            </button>
            <button
              type="button"
              className={"chip" + (house.companionPet === selected ? " on" : "")}
              onClick={() => onChange({ ...house, companionPet: selected })}
              data-testid="set-companion"
            >
              {house.companionPet === selected ? "正在陪玩闯关" : "设为陪玩萌宠"}
            </button>
            <div className="chip-row">
              {wearables.map((id) => {
                const locked = !isOutfitUnlocked(house, selected, id);
                const label = id === "none" ? "原装" : ACCESSORY_META[id].name;
                return (
                  <button
                    key={id}
                    type="button"
                    className={"chip" + (pet.worn === id ? " on" : "")}
                    disabled={locked}
                    onClick={() => wear(id)}
                    data-testid={"wear-" + id}
                  >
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
          <div className="house-panel">
            <div className="shop-grid">
              {FURNITURE.map((f) => {
                const owned = house.ownedFurniture.includes(f.id);
                const on = house.placedFurniture.includes(f.id);
                return (
                  <div key={f.id} className="shop-card">
                    <div className="shop-emoji">
                      <FurnitureArt id={f.id} />
                    </div>
                    <div className="shop-name">{f.name}</div>
                    <div className="muted">{f.desc}</div>
                    {owned ? (
                      <button type="button" className="chip on" onClick={() => togglePlace(f.id)} data-testid={"place-" + f.id}>
                        {on ? "收纳" : "摆放"}
                      </button>
                    ) : (
                      <button type="button" className="chip" onClick={() => buyFurniture(f.id, f.price)} data-testid={"buy-" + f.id}>
                        <CoinIcon size={14} /> {f.price}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="shop-name" style={{ marginTop: 10 }}>
              策略道具补给
            </div>
            <div className="shop-grid">
              {(Object.keys(ITEM_META) as ItemId[]).map((id) => (
                <div key={id} className="shop-card" data-testid={"shop-item-" + id}>
                  <div className="shop-emoji">{ITEM_META[id].emoji}</div>
                  <div className="shop-name">
                    {ITEM_META[id].name} ×{house.items[id]}
                  </div>
                  <div className="muted">{ITEM_META[id].desc}</div>
                  <button type="button" className="chip" onClick={() => buyItem(id)} data-testid={"buy-item-" + id}>
                    <CoinIcon size={14} /> {ITEM_PRICES[id]}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "book" && (
          <div className="house-panel shop-grid">
            {RARE_PETS.map((r) => {
              const owned = house.rarePets.includes(r.id);
              const egg = house.eggs.includes(r.id);
              const shards = house.shards[r.id] ?? 0;
              return (
                <div key={r.id} className="shop-card" data-testid={"rare-" + r.id}>
                  {egg ? <div className="egg-card">🥚</div> : <RareAvatar id={r.id} size={48} />}
                  <div className="shop-name">{r.name}</div>
                  <div className="muted">{owned ? r.desc : egg ? "碎片已集齐，点击孵化！" : shards + "/" + SHARD_NEED + " 碎片"}</div>
                  {!owned && !egg && (
                    <button type="button" className="chip" onClick={() => buyShard(r.id)} data-testid={"buy-shard-" + r.id}>
                      兑换碎片
                    </button>
                  )}
                  {egg && (
                    <button type="button" className="chip on" onClick={() => hatch(r.id)} data-testid={"hatch-" + r.id}>
                      孵化
                    </button>
                  )}
                  {r.id === "honeyPudding" && !owned && !egg && (
                    <button type="button" className="chip" onClick={() => buyRare(r.id)}>
                      邀请 <CoinIcon size={14} />
                      800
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
