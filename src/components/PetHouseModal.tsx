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
  companionSkill,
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
import { FurnitureArt } from "./HouseFurniture";
import { useRoomCamera } from "../room3d/useRoomCamera";
import { RoomArt } from "./RoomArt";
import { CoinIcon, FishIcon, WalletAmount } from "./Icons";

const SHARD_PRICES = { fish: 3, coins: 40 } as const;

interface Props {
  house: PetHouseState;
  stars: number;
  onClose: () => void;
  onChange: (next: PetHouseState) => void;
  onRoomSound: (action: PetAction | "feed" | "window", t: number) => void;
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

// Space out the cast in two staggered rows. Each pet walks near its own
// spot, so a long stay in the room doesn't strand pets on top of each other.
function homeSpot(id: number, extra: number): LivePet {
  const total = 6 + extra;
  const back = Math.ceil(total / 2);
  const row = id < back ? 0 : 1;
  const count = row ? total - back : back;
  const k = row ? id - back : id;
  const spacing = count === 3 ? 27 : 92 / count;
  return { id, x: 50 + spacing * (k - (count - 1) / 2) + (row ? 2 : -2), y: row ? 85 : 66, pose: "idle", hidden: false };
}

const PERIODS: { id: DayPeriod; label: string }[] = [
  { id: "dawn", label: "清晨" },
  { id: "day", label: "白天" },
  { id: "dusk", label: "黄昏" },
  { id: "night", label: "夜晚" },
];

export function PetHouseModal({ house, stars, onClose, onChange, onRoomSound, onHatchSound }: Props) {
  const [tab, setTab] = useState<"pets" | "shop" | "book">("pets");
  const [selected, setSelected] = useState(0);
  const [bubble, setBubble] = useState("");
  const [mood, setMood] = useState<PetAction | "idle">("idle");
  const [dragging, setDragging] = useState<FurnitureId | null>(null);
  const [pickedFurn, setPickedFurn] = useState<FurnitureId | null>(null);
  const [hatching, setHatching] = useState<RarePetId | null>(null);
  const [period, setPeriod] = useState<DayPeriod>(dayPeriodOf());
  const [followClock, setFollowClock] = useState(true);
  const [shot, setShot] = useState("");
  const extra = house.rarePets.length;
  const [lives, setLives] = useState<LivePet[]>(() => house.pets.map((_, i) => homeSpot(i, extra)));
  const [windowSpark, setWindowSpark] = useState(0);
  const [reaction, setReaction] = useState(0);
  const featured = lives[selected];
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const [focused,setFocused]=useState(false);
  const [feeding,setFeeding]=useState(false);
  const camera=useRoomCamera(sceneRef,{house,lives,period,selected,mood,reaction,focus:focused,shop:tab==="shop",feeding});
  useEffect(() => {if(camera.flat)setFocused(false);},[camera.flat]);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const houseRef = useRef(house);
  houseRef.current = house;
  const draggingRef = useRef<FurnitureId | null>(null);
  const pet = house.pets[selected];
  const skill = companionSkill(selected, pet.level);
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
    if (!bubble) return;
    const timer = window.setTimeout(() => setBubble(""), 2250);
    return () => window.clearTimeout(timer);
  }, [bubble, reaction]);

  useEffect(() => {
    if (mood === "idle") return;
    const timer = window.setTimeout(() => {
      setMood("idle");
      setLives(prev => prev.map(p => homeSpot(p.id, extra)));
    }, 2300);
    return () => window.clearTimeout(timer);
  }, [reaction, mood, extra]);

  useEffect(() => {
    if (mood !== "idle") return;
    // The 3D room owns its gait and paths. Clear any leftover illustrated pose.
    if (!camera.flat) {
      setLives(prev=>prev.some(p=>p.pose!=="idle") ? prev.map(p=>homeSpot(p.id,extra)) : prev);
      return;
    }
    if (tab === "shop" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      const n = Math.floor(Math.random() * 6);
      const pose = (["walk", "stretch", "rest", "roll", "nuzzle"] as const)[Math.floor(Math.random() * 5)];
      const shift = Math.random() > .5 ? 1 : -1;
      setLives(prev => prev.map(p => {
        const spot = homeSpot(p.id, extra);
        if (p.id === n) return { ...spot, x: spot.x + shift * (extra ? 2 : 5), pose };
        if (pose === "nuzzle" && p.id === n + shift && p.id < 6 && spot.y === homeSpot(n, extra).y) {
          return { ...spot, x: spot.x - shift * 3, pose };
        }
        return spot;
      }));
    }, 2700);
    return () => window.clearInterval(id);
  }, [camera.flat, mood, extra, tab]);

  const reactToPet = (i: number, action: PetAction, place?: "bed" | "sofa" | "feed") => {
    setFeeding(place === "feed");
    onRoomSound(place === "feed" ? "feed" : action, i);
    setSelected(i);
    setMood(action);
    setReaction(v => v + 1);
    setLives(prev => prev.map(p => {
      const spot = homeSpot(p.id, extra);
      if (action === "chase") return { ...spot, pose: "chase" };
      if (i !== p.id) return spot;
      if (place === "sofa") return { ...spot, x: 33, y: 46, pose: "rest" };
      if (place === "bed") return { ...spot, x: 79, y: 55, pose: "sleep", hidden: true };
      return { ...spot, pose: action === "sleep" ? "sleep" : action === "cute" ? "roll" : "stretch" };
    }));
  };

  const feed = (): void => {
    if (house.fish <= 0) {
      setBubble("小鱼干不够啦，去闯关收集吧～");
      return;
    }
    const pets = house.pets.map((p, i) => (i === selected ? applyPetXp(p, FEED_XP).pet : p));
    const next = { ...house, fish: house.fish - 1, pets, rarePets: evaluateRareUnlocks({ ...house, pets }, stars) };
    onChange(next);
    reactToPet(selected, "pet", "feed");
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

  const buyShard = (id: RarePetId, currency: keyof typeof SHARD_PRICES): void => {
    if (house.rarePets.includes(id) || house.eggs.includes(id)) return;
    const price = SHARD_PRICES[currency];
    if (house[currency] < price) return;
    const next = addShard({ ...house, [currency]: house[currency] - price }, id, 1);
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
    setShot("");
    reactToPet(i, "pet");
    setBubble(PET_LINES[i][Math.min(4, house.pets[i].level - 1)]);
  };

  const act = (action: PetAction): void => {
    setShot("");
    reactToPet(selected, action);
    const lines = ACTION_LINES[action];
    setBubble(lines[Math.floor(Math.random() * lines.length)]);
  };

  const setTheme = (id: RoomThemeId): void => {
    setShot("");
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
      setWindowSpark(n => n + 1);
      onRoomSound("window", selected);
      setBubble(period === "night" ? "快看，一颗流星！" : "窗边飘来了几片花瓣～");
      return;
    }
    if (kind === "sofa") {
      reactToPet(1, "sleep", "sofa");
      setBubble("小猫跳上软软的坐垫蜷成一团～");
      return;
    }
    if (kind === "bed") {
      reactToPet(0, "sleep", "bed");
      setBubble("小兔钻进暖暖的小窝，只露出长耳朵～");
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
    const floor = camera.view.current?.floor(clientX,clientY,id);
    const current = houseRef.current;
    const prev = furniturePosOf(current, id);
    onChange({
      ...current,
      furniturePos: { ...current.furniturePos, [id]: { ...prev, ...(floor ?? {x,y}) } },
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
      const url = camera.flat ? await captureHousePng(scene) : camera.view.current?.snapshot();
      if(!url) throw new Error("Room not ready");
      setShot(url);
      downloadPng(url, "mengchong-house.png");
      (window as unknown as { __MC_LAST_SHOT?: string }).__MC_LAST_SHOT = url;
      setBubble(focused ? "特写已保存" : "合影保存好啦，可以分享给朋友～");
    } catch {
      setBubble("合影还没准备好，再试一次吧");
    }
  };

  const overlay: CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(59, 39, 69, 0.46)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 40,
    padding: "12px 8px calc(12px + env(safe-area-inset-bottom))",
  };

  const wearables: AccessoryId[] = ["none", "bow", "scarf", "strawberry", "sunglasses", "crown", ...house.dailyOutfits];

  return (
    <div style={overlay} role="dialog" aria-label="萌宠小屋" data-testid="pet-house">
      <div className={"house-sheet pet-home" + (camera.flat ? "" : " home-3d")} style={{ "--room-tone": roomLookOf(house.roomTheme).accent } as CSSProperties}>
        <div className="house-head">
          <div>
            <div className="house-title">萌宠小屋{!camera.flat && <span className="room-badge">3D</span>}</div>
            <div className="house-wallet">
              <WalletAmount fish={house.fish} coins={house.coins} stars={stars} />
            </div>
          </div>
          <div className="top-actions">
            <button type="button" className="chip" onClick={() => void saveShot()} data-testid="save-house-shot">
              <svg width="16" height="16" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2" aria-hidden><path d="M3 6H7L9 3H15L17 6H21V20H3Z" strokeLinejoin="round"/><circle cx="12" cy="13" r="4"/></svg> {focused ? "保存特写" : "保存合影"}
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭小屋">
              ×
            </button>
          </div>
        </div>

        <div className="room-column">
        <div className="theme-row" data-testid="theme-row">
          {ROOM_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              className={"chip" + (house.roomTheme === t.id ? " on" : "")}
              onClick={() => setTheme(t.id)}
              aria-label={t.name} aria-pressed={house.roomTheme === t.id}
              data-testid={"theme-" + t.id}
            >
              <i style={{ background: t.accent }} />{t.name}
            </button>
          ))}
        </div>

        <div
          ref={sceneRef}
          className={"house-scene room25 " + (camera.flat ? "" : "model-room ") + (focused ? "close-view " : "") + "theme-" + house.roomTheme + " period-" + period + (mood === "chase" ? " chasing" : "") + (tab === "shop" ? " arranging" : "")}
          data-testid="pet-house-scene"
          data-period={period}
          data-theme={house.roomTheme}
          style={{ background: roomLookOf(house.roomTheme).wallCss }}
        >
          {camera.flat ? <RoomArt theme={house.roomTheme} period={period}/> :
            <>
              <canvas ref={camera.canvas} className="room-webgl" data-testid="room-3d" aria-label="立体小屋，拖动可旋转视角"/>
              <div className="room-loading" role="status"><AnimalAvatar t={0} size={60}/>小屋准备中…</div>
            </>}
          <button type="button" data-anchor="window" className="room-window" data-testid="room-window" onClick={() => interact("window")} aria-label="窗户">
            {windowSpark > 0 && <i key={windowSpark} className="window-spark"/>}
          </button>
          <button type="button" data-anchor="sofa" className="room-sofa" data-testid="room-sofa" onClick={() => interact("sofa")} aria-label="沙发"/>
          <button type="button" data-anchor="bed" className="room-bed" data-testid="room-bed" onClick={() => interact("bed")} aria-label="宠物窝"/>
          <button type="button" data-anchor="rug" className="room-rug" data-testid="room-rug" onClick={() => interact("toy")} aria-label="地毯"/>
          <button
            type="button"
            className="period-chip"
            data-testid="period-chip"
            onClick={() => {
              const idx = PERIODS.findIndex((p) => p.id === period);
              const next = PERIODS[(idx + 1) % PERIODS.length];
              if (!followClock && next.id === dayPeriodOf()) {
                setFollowClock(true);
              } else {
                setFollowClock(false);
              }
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
                data-anchor={id}
                onPointerDown={(e) => onFurnDown(id, e)}
                onPointerMove={(e) => onFurnMove(id, e)}
                onPointerUp={(e) => onFurnUp(id, e)}
                onPointerCancel={(e) => onFurnUp(id, e)}
                data-testid={"furn-" + id}
                data-rot={pos.rot ?? 0}
                aria-label={FURNITURE.find((f) => f.id === id)?.name}
              >
                {camera.flat && <FurnitureArt id={id} />}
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
                aria-label={PALETTES[lp.id].name} aria-pressed={selected === lp.id}
                onClick={() => tapPet(lp.id)}
                data-anchor={"pet"+lp.id}
                data-testid={"live-pet-" + lp.id}
                data-pose={lp.pose}
              >
                {lp.hidden ? (
                  <span className="peek-ears" data-testid="rabbit-peek">
                    {camera.flat && <AnimalAvatar t={0} size={28} accessory={p.worn} level={p.level} />}
                  </span>
                ) : (
                  camera.flat && <AnimalAvatar seated t={lp.id} size={lp.id === selected ? 58 : 52} accessory={p.worn} level={p.level} mood={avatarMood} />
                )}
              </button>
            );
          })}
          {house.rarePets.map((id, i) => (
            <button
              key={id}
              type="button"
              className="live-pet rare" data-anchor={"pet"+(6+i)}
              aria-label={RARE_PETS.find(r => r.id === id)?.name}
              style={{ left: homeSpot(6 + i, extra).x + "%", top: homeSpot(6 + i, extra).y + "%" }}
              onClick={() => {
                setBubble(RARE_PETS.find((r) => r.id === id)?.desc ?? "稀有萌宠来陪你啦");
                onRoomSound("pet", { sakuraFold: 1, starUnicorn: 0, honeyPudding: 2, auroraFox: 5 }[id]);
              }}
            >
              {camera.flat && <RareAvatar seated id={id} size={46} />}
            </button>
          ))}
          {camera.flat && mood === "chase" && <div className="chase-toy" aria-hidden />}
          {featured && (mood === "sleep" || mood === "pet" || mood === "cute") && (
            <div data-anchor="reaction" key={reaction} className={mood === "sleep" ? "zzz-float social-zzz" : "heart-pop"}
              data-testid={mood === "sleep" ? "social-zzz" : "social-hearts"}
              style={{left: featured.x + "%", top: featured.y + "%"}}>
              {mood === "sleep" ? "Zzz" : "♥ ♥"}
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
          {shot && (
            <button type="button" className="shot-preview" onClick={() => setShot("")} aria-label="收起合影预览">
              <img src={shot} alt="小屋合影预览" data-testid="house-shot-preview" />
              <span aria-hidden>×</span>
            </button>
          )}
          {hatching && (
            <div className="hatch-overlay" data-testid="hatch-anim">
              <div className="hatch-egg">🥚</div>
              <div>闪光摇晃，破壳出场！</div>
            </div>
          )}
        </div>

        <div className="room-tools">
          {!camera.flat && <>
            <button type="button" data-testid="room-focus" aria-pressed={focused} onClick={() => {setShot("");setFocused(!focused);setPickedFurn(null);}}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden stroke="currentColor" strokeWidth="2.3" fill="none" strokeLinecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22M7 10H13"/>{!focused && <path d="M10 7V13"/>}</svg>
              {focused ? "看全屋" : "宠物特写"}
            </button>
            <button type="button" className="turn-room" aria-label="向左转动视角" onClick={()=>camera.view.current?.rotate(.14,0)}>‹</button>
            {focused
              ? <button type="button" data-testid="next-pet" onClick={()=>tapPet((selected+1)%6)}>换一只</button>
              : <button type="button" data-testid="room-reset" onClick={()=>camera.view.current?.reset()}>回正</button>}
            <button type="button" className="turn-room" aria-label="向右转动视角" onClick={()=>camera.view.current?.rotate(-.14,0)}>›</button>
          </>}
          {camera.unavailable ? <span>当前设备使用插画模式</span> :
            <button type="button" className="room-mode" data-testid="room-mode" onClick={() => {
              setFocused(false);setShot("");setPickedFurn(null);camera.toggle();
            }}>{camera.flat ? "切到 3D" : "切到插画"}</button>}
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

        </div>
        <div className="room-info">
        <div className="house-tabs">
          <button type="button" className={tab === "pets" ? "on" : ""} onClick={() => setTab("pets")}>
            萌宠
          </button>
          <button type="button" className={tab === "shop" ? "on" : ""} onClick={() => { setShot("");setFocused(false);setTab("shop"); }}>
            家具仓库
          </button>
          <button type="button" className={tab === "book" ? "on" : ""} onClick={() => setTab("book")}>
            图鉴
          </button>
        </div>

        {tab === "pets" && (
          <div className="house-panel pet-profile">
            <div className="house-pet-name">
              <AnimalAvatar t={selected} level={pet.level} size={30} accessory={pet.worn}/>
              <b>{PALETTES[selected].name}</b>
              <span>Lv.{pet.level} · {growthLabel(stage)}</span>
            </div>
            {!camera.flat && <div className="room-friends" aria-label="选择萌宠">
              {house.pets.map((p,i)=><button type="button" key={i} data-testid={"friend-"+i}
                aria-label={"选择"+PALETTES[i].name} aria-pressed={selected===i}
                onClick={()=>tapPet(i)}>
                <AnimalAvatar t={i} level={p.level} size={40} accessory={p.worn}/>
              </button>)}
            </div>}
            <div className="xp-bar">
              <div style={{ width: `${Math.min(100, (progress.cur / progress.need) * 100)}%` }} />
            </div>
            <div className="muted pet-quote">{line}</div>
            <div className="skill-note" data-testid="skill-preview">
              <span><b>陪玩技能 · {skill.name}</b>{skill.description}</span>
            </div>
            <div className="feed-forecast" data-testid="feed-forecast">
              {forecast}
            </div>
            <div className="care-row">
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
            </div>
            <div className="closet-label">换装</div>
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
            <div className="closet-label">表情</div>
            <div className="chip-row">
              {(Object.keys(EXPRESSION_META) as ExpressionId[]).map((id) => {
                const locked = !pet.unlockedExpressions.includes(id);
                return (
                  <button key={id} data-testid={"expression-"+id} type="button" className={"chip" + (pet.expression === id ? " on" : "")} disabled={locked} onClick={() => setExpression(id)}>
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
                    <div className="shard-options">
                      <span>任选一种兑换 1 枚</span>
                      {(["fish", "coins"] as const).map((currency) => (
                        <button key={currency} type="button" className="chip"
                          aria-label={"用 " + SHARD_PRICES[currency] + (currency === "fish" ? " 条小鱼干" : " 枚金币") + "兑换 1 枚" + r.name + "碎片"}
                          disabled={house[currency] < SHARD_PRICES[currency]}
                          onClick={() => buyShard(r.id, currency)} data-testid={"buy-shard-" + r.id + "-" + currency}>
                          {currency === "fish" ? <FishIcon size={17} /> : <CoinIcon size={17} />}
                          {SHARD_PRICES[currency]}
                        </button>
                      ))}
                    </div>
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
    </div>
  );
}
