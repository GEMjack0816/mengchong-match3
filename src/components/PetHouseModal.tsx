import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import {
  ACCESSORY_META,
  ACTION_LINES,
  EXPRESSION_META,
  FURNITURE,
  PET_LINES,
  RARE_PETS,
  ROOM_THEMES,
  addShard,
  applyPetXp,
  evaluateRareUnlocks,
  feedForecast,
  furniturePosOf,
  isOutfitUnlocked,
  xpToNext,
} from "../game/petHouseData";
import type { AccessoryId, DayPeriod, ExpressionId, FurnitureId, PetAction, PetHouseState, RarePetId, RoomThemeId } from "../game/types";
import { FEED_XP, ITEM_META, ITEM_PRICES, PALETTES, SHARD_NEED, dayPeriodOf, growthLabel, growthStage } from "../game/types";
import type { ItemId } from "../game/types";
import { AnimalAvatar, RareAvatar } from "./AnimalAvatar";
import { CoinIcon, FishIcon, WalletAmount } from "./Icons";

interface Props {
  house: PetHouseState;
  stars: number;
  onClose: () => void;
  onChange: (next: PetHouseState) => void;
  onFeedSound: (t: number) => void;
  onHatchSound: () => void;
}

interface LivePet {
  id: number;
  x: number;
  y: number;
  mood: PetAction | "idle" | "walk";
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
  const [hatching, setHatching] = useState<RarePetId | null>(null);
  const [period, setPeriod] = useState<DayPeriod>(dayPeriodOf());
  const [followClock, setFollowClock] = useState(true);
  const [zzz, setZzz] = useState(false);
  const [lives, setLives] = useState<LivePet[]>(() =>
    house.pets.map((_, i) => ({ id: i, x: 18 + i * 12, y: 68 + (i % 2) * 8, mood: "idle", hidden: false })),
  );
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const pet = house.pets[selected];
  const progress = xpToNext(pet.level, pet.xp);
  const line = PET_LINES[selected][Math.min(PET_LINES[selected].length - 1, pet.level - 1)];
  const stage = growthStage(pet.level);
  const theme = ROOM_THEMES.find((t) => t.id === house.roomTheme) ?? ROOM_THEMES[0];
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
      setLives((prev) =>
        prev.map((p) => {
          if (p.hidden) return p;
          const roll = Math.random();
          if (p.id === 1 && roll > 0.72) return { ...p, x: 28, y: 58, mood: "sleep" };
          if (p.id === 0 && roll > 0.78) return { ...p, x: 16, y: 74, mood: "sleep", hidden: true };
          const nx = Math.max(10, Math.min(88, p.x + (Math.random() - 0.5) * 16));
          const ny = Math.max(52, Math.min(86, p.y + (Math.random() - 0.5) * 10));
          return { ...p, x: nx, y: ny, mood: roll > 0.85 ? "chase" : "walk", hidden: false };
        }),
      );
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
  };

  const act = (action: PetAction): void => {
    setMood(action);
    const lines = ACTION_LINES[action];
    setBubble(lines[Math.floor(Math.random() * lines.length)]);
    onFeedSound(selected);
    if (action === "sleep") setZzz(true);
    if (action === "chase") {
      setLives((prev) => prev.map((p) => ({ ...p, mood: "chase", hidden: false })));
    }
  };

  const setTheme = (id: RoomThemeId): void => {
    onChange({ ...house, roomTheme: id });
  };

  const resetLayout = (): void => {
    onChange({ ...house, furniturePos: {} });
  };

  const interact = (kind: string): void => {
    if (kind === "window") {
      setBubble(period === "night" ? "窗外星星一闪一闪～" : "窗外云朵慢慢飘过～");
      return;
    }
    if (kind === "sofa") {
      setSelected(1);
      setMood("sleep");
      setLives((prev) => prev.map((p) => (p.id === 1 ? { ...p, x: 30, y: 56, mood: "sleep", hidden: false } : p)));
      setBubble("小猫跳上沙发蜷成一团～");
      return;
    }
    if (kind === "bed") {
      setSelected(0);
      setMood("sleep");
      setZzz(true);
      setLives((prev) => prev.map((p) => (p.id === 0 ? { ...p, x: 16, y: 76, mood: "sleep", hidden: true } : p)));
      setBubble("小兔钻进宠物窝，只露出长耳朵～");
      window.setTimeout(() => {
        setLives((prev) => prev.map((p) => (p.id === 0 ? { ...p, hidden: false, mood: "idle" } : p)));
        setZzz(false);
      }, 2200);
      return;
    }
    if (kind === "toy") {
      act("chase");
      setBubble("逗猫棒飞起来，大家追着跑！");
      return;
    }
    setBubble("家具软软的，摸起来好舒服～");
  };

  const onFurnDown = (id: FurnitureId, e: PointerEvent<HTMLButtonElement>): void => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = { x: e.clientX, y: e.clientY };
    setDragging(id);
  };

  const onFurnMove = (id: FurnitureId, e: PointerEvent<HTMLButtonElement>): void => {
    if (dragging !== id) return;
    const scene = sceneRef.current;
    if (!scene) return;
    const rect = scene.getBoundingClientRect();
    const x = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(8, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
    onChange({
      ...house,
      furniturePos: { ...house.furniturePos, [id]: { x, y } },
    });
  };

  const onFurnUp = (id: FurnitureId, e: PointerEvent<HTMLButtonElement>): void => {
    const start = dragStart.current;
    setDragging(null);
    dragStart.current = null;
    if (!start) return;
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) < 7) interact(id === "creamBed" ? "bed" : "furn");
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
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭小屋">
            ×
          </button>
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
          style={{ background: theme.wall }}
        >
          <div className="room-wall" />
          <div className="room-floor" />
          <button type="button" className="room-window" data-testid="room-window" onClick={() => interact("window")} aria-label="窗户">
            <span className="window-sky" />
            {period === "night" ? <span className="window-moon">🌙</span> : <span className="window-sun">{period === "dusk" ? "🌇" : "☁️"}</span>}
          </button>
          <button type="button" className="room-sofa" data-testid="room-sofa" onClick={() => interact("sofa")} aria-label="沙发">
            沙发
          </button>
          <button type="button" className="room-bed" data-testid="room-bed" onClick={() => interact("bed")} aria-label="宠物窝">
            窝
          </button>
          <button type="button" className="room-rug" data-testid="room-rug" onClick={() => interact("toy")} aria-label="地毯">
            毯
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
            return (
              <button
                key={id}
                type="button"
                className={"furn-drag" + (dragging === id ? " lifted" : "")}
                style={{ left: pos.x + "%", top: pos.y + "%" }}
                onPointerDown={(e) => onFurnDown(id, e)}
                onPointerMove={(e) => onFurnMove(id, e)}
                onPointerUp={(e) => onFurnUp(id, e)}
                onPointerCancel={(e) => onFurnUp(id, e)}
                data-testid={"furn-" + id}
                aria-label={FURNITURE.find((f) => f.id === id)?.name}
              >
                {FURNITURE.find((f) => f.id === id)?.emoji ?? "★"}
              </button>
            );
          })}
          {lives.map((lp) => {
            const p = house.pets[lp.id];
            return (
              <button
                key={lp.id}
                type="button"
                className={"live-pet stage-" + growthStage(p.level) + (selected === lp.id ? " on" : "") + (lp.mood === "walk" ? " walking" : "")}
                style={{ left: lp.x + "%", top: lp.y + "%" }}
                onClick={() => tapPet(lp.id)}
                data-testid={"live-pet-" + lp.id}
              >
                {lp.hidden ? (
                  <span className="peek-ears" data-testid="rabbit-peek">
                    🐰
                  </span>
                ) : (
                  <AnimalAvatar t={lp.id} size={lp.id === selected ? 54 : 46} accessory={p.worn} level={p.level} mood={selected === lp.id ? mood : lp.mood === "sleep" ? "sleep" : "idle"} />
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
          {zzz && <div className="zzz-float">Zzz</div>}
          {bubble && <div className="house-bubble">{bubble}</div>}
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
            家具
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
                    <div className="shop-emoji">{f.emoji}</div>
                    <div className="shop-name">{f.name}</div>
                    <div className="muted">{f.desc}</div>
                    {owned ? (
                      <button type="button" className="chip on" onClick={() => togglePlace(f.id)}>
                        {on ? "收起" : "摆放"}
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
