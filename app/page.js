"use client";
import Tokens from "./tokens";
import Wiki from "./wiki";
import { useEffect, useState } from "react";
import {
  ChartColumn,
  BrainCircuit,
  House,
  Layers,
  Brain,
  Sun,
  Moon,
  Terminal,
  Boxes,
  Clock3,
  X,
  ChevronRight,
  Activity,
  Network,
} from "lucide-react";
const fmt = (n) => n.toLocaleString("en-US");
const time = (s) =>
  new Date(s).toLocaleTimeString("th-TH", {
    timeZone: "Asia/Bangkok",
    hour: "2-digit",
    minute: "2-digit",
  });
const labels = ["โทเคนวันนี้", "Input วันนี้", "Output วันนี้"];
const tabs = ["ภาพรวม", "เซสชัน", "ความจำ", "การเชื่อมต่อ", "Tokens"];
const icons = [House, Layers, Brain, Network, ChartColumn];
function Card({ row: r, open }) {
  const total = r.input + r.output;
  return (
    <button className="card" onClick={open}>
      <span className={"device " + (r.driver || "").split(" ")[0]}>
        {r.driver === "Claude" ? (
          <Sun size={24} />
        ) : r.driver === "Grok Build" ? (
          <Activity size={24} />
        ) : (
          <Terminal size={24} />
        )}
      </span>
      <span className="info">
        <strong>{r.model}</strong>
        <small>
          {r.summary ? (
            <>
              <i className="online" />
              {r.historical ? "ใช้งานวันนี้" : "เปิดใช้งาน"}
            </>
          ) : (
            <>
              <Clock3 size={12} />
              {time(r.time)} · {r.id.slice(-6)}
            </>
          )}
        </small>
      </span>
      {r.summary && !r.count ? (
        <span className="missing">{r.stale ? "รอซิงก์ข้อมูล" : "ยังไม่มียอดวันนี้"}</span>
      ) : (
        [
          [total, "Tokens", 100],
          [r.output, "Output", (100 * r.output) / total],
          [r.cache, "Cache", (100 * r.cache) / r.input],
        ].map(([n, label, w]) => (
          <span className="metric" key={label}>
            {label === "Cache" ? Math.round(w || 0) + "%" : fmt(n)}
            <small>{label}</small>
            <i style={{ "--w": (w || 0) + "%" }} />
          </span>
        ))
      )}
      <ChevronRight size={15} />
    </button>
  );
}
export default function Page() {
  const [{ rows, notes, daily = [], history = [], providers = [] }, set] =
    useState({
      rows: [],
      notes: [],
    });
  const [tab, go] = useState(0),
    [light, toggle] = useState(false),
    [metric, pick] = useState(0),
    [status, mark] = useState("…"),
    [id, select] = useState("");
  async function refresh() {
    try {
      const res = await fetch("/api");
      if (!res.ok) throw Error();
      const data = await res.json();
      set(data);
      mark(data.stale ? "Stale" : "Live");
    } catch {
      mark("Offline");
    }
  }
  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (!document.hidden) refresh();
    }, 10000);
    return () => clearInterval(t);
  }, []);
  async function change(data) {
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (r.status === 409) {
        alert("หน้าถูกแก้ไขแล้ว กรุณาเปิดฉบับล่าสุดก่อนบันทึก");
        await refresh();
        return false;
      }
      if (!r.ok) throw Error();
      await refresh();
      return true;
    } catch {
      alert("บันทึกไม่สำเร็จ");
    }
  }
  const sum = (k) => rows.reduce((s, r) => s + r[k], 0),
    input = sum("input"),
    output = sum("output");
  const shown = providers.slice(0, 6).map((p) => {
      const sessions = rows.filter((r) => r.provider === p.id);
      const total = (k) => sessions.reduce((s, r) => s + r[k], 0);
      return {
        ...p,
        model: p.name,
        summary: true,
        stale: status !== "Live",
        count: sessions.length,
        input: total("input"),
        output: total("output"),
        cache: total("cache"),
      };
    }),
    gap = Math.min(115, 550 / (shown.length || 1)),
    detail = rows.find((r) => r.id === id);
  function open(r) {
    select(r.id);
    go(1);
  }
  return (
    <main className={light ? "light" : ""}>
      <header>
        <b>
          <BrainCircuit size={29} />
          T3 Brain
        </b>
        <nav>
          {tabs.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                key={s}
                className={tab === i ? "active" : ""}
                onClick={(e) => {
                  select("");
                  e.currentTarget.closest("main").scrollTop = 0;
                  go(i);
                }}
              >
                <Icon size={16} />
                {s}
              </button>
            );
          })}
        </nav>
        <aside>
          <Activity size={18} color={status === "Live" ? "#50e6aa" : "gray"} />
          {status}
          <button aria-label="สลับธีม" onClick={() => toggle(!light)}>
            {light ? <Sun /> : <Moon />}
          </button>
        </aside>
      </header>
      {!tab ? (
        <section className="map">
          <svg className="wires" viewBox="0 0 1200 620" fill="none">
            {["#9276ff", "#479aff"].map((color, i) => (
              <g key={color} stroke={color}>
                <path
                  d={
                    i
                      ? "M124 455 C190 455 193 380 260 380"
                      : "M124 180 C190 180 193 290 260 290"
                  }
                />
                <circle cx="124" cy={i ? 455 : 180} r="3" fill={color} />
              </g>
            ))}
            <path d="M390 147V193" stroke="#aa80ff" strokeDasharray="4 5" />
            {shown.map((r, i) => {
              const offset = i - (shown.length - 1) / 2,
                y = 310 + offset * gap,
                start = 335 + offset * 35,
                color = i < 2 ? "#8976ff" : "#44d999";
              return (
                <g stroke={color} key={r.id}>
                  <path
                    d={`M${528 - Math.abs(offset) * 10} ${start} C600 ${start} 590 ${y} 696 ${y}`}
                    strokeDasharray={i < 2 ? "" : "4 5"}
                  />
                  <circle cx="696" cy={y} r="3" fill={color} />
                  <circle cx="671" cy={y} r="7" fill="var(--bg)" />
                  <path d={`M668 ${y}h6m-3 -3v6`} />
                </g>
              );
            })}
          </svg>
          <button className="node memory" onClick={() => go(2)}>
            <Brain className="memory-icon" strokeWidth={1.7} />
            Memory<small>{notes.length} บันทึก</small>
          </button>
          <button className="node codex" onClick={() => go(1)}>
            <span>
              <Terminal size={32} />
            </span>
            Sessions<small>{rows.length} เซสชัน</small>
          </button>
          <button className="node store" onClick={() => go(3)}>
            <span>
              <Boxes size={32} />
            </span>
            Podman<small>Local</small>
          </button>
          <button className="orb" onClick={() => pick((metric + 1) % 3)}>
            <span className="orb-halo" aria-hidden="true" />
            <span className="orb-aurora" aria-hidden="true" />
            <span className="orb-core" aria-hidden="true" />
            <span className="orb-glass" aria-hidden="true" />
            <span className="orb-flash" aria-hidden="true" />
            <span className="orb-bolts" aria-hidden="true">
              <svg viewBox="0 0 200 200">
                <path
                  className="bolt bolt-a"
                  d="M84 14 73 33 86 38 61 64 76 71 49 99 66 107 42 136 57 145 38 174"
                />
                <path className="bolt bolt-a" d="M61 64 88 73 79 86 97 92" />
                <path
                  className="bolt bolt-b"
                  d="M118 12 131 34 116 41 143 68 128 76 155 104 139 113 162 142 147 151 166 176"
                />
                <path
                  className="bolt bolt-b"
                  d="M143 68 116 79 127 91 108 98"
                />
                <path
                  className="bolt bolt-c"
                  d="M58 158 74 149 83 162 101 151 114 165 133 153 149 166"
                />
              </svg>
            </span>
            <strong key={metric}>
              {status !== "Live" && !rows.length
                ? "…"
                : fmt([input + output, input, output][metric])}
            </strong>
            {labels[metric]}
            <span className="source">ทุก Provider</span>
          </button>
          <div className="dots">
            {labels.map((s, i) => (
              <button
                key={s}
                aria-label={s}
                aria-pressed={metric === i}
                onClick={() => pick(i)}
              />
            ))}
          </div>
          <div className="stack" style={{ "--gap": gap / 12 + "cqw" }}>
            {shown.map((r) => (
              <Card
                key={r.id}
                row={r}
                open={() => {
                  select("");
                  go(r.count ? 1 : 3);
                }}
              />
            ))}
            {!shown.length && (
              <p>
                {status === "Offline"
                  ? "เชื่อมต่อไม่ได้"
                  : status === "Live"
                    ? "ยังไม่มี Provider เปิดใช้งาน"
                    : "กำลังโหลด…"}
              </p>
            )}
            {providers.length > 6 && (
              <button className="more" onClick={() => go(3)}>
                ดูทั้งหมด {providers.length} Providers
              </button>
            )}
          </div>
        </section>
      ) : (
        <article>
          <h1>
            {tabs[tab]}
            <button aria-label="ปิด" onClick={() => go(0)}>
              <X />
            </button>
          </h1>
          {tab === 4 && (
            <Tokens daily={daily} providers={providers} status={status} />
          )}
          {tab === 1 && (
            <>
              {detail && (
                <div className="panel">
                  <b>
                    {detail.model} · {detail.turns} รอบ{" "}
                    {detail.partial ? "(ข้อมูลบางส่วน)" : ""}
                  </b>
                  <p>{detail.id}</p>Input {fmt(detail.input)} · Cached input{" "}
                  {fmt(detail.cache)} · Output {fmt(detail.output)}
                </div>
              )}
              <p>วันนี้ · เฉพาะรอบที่จบแล้วตามเวลาไทย · Cache นับรวมใน Input แล้ว</p>
              {rows.map((r) => (
                <Card row={r} key={r.id} open={() => open(r)} />
              ))}
              {!rows.length && "ยังไม่มีเซสชัน"}
            </>
          )}
          {tab === 2 && (
            <Wiki notes={notes} history={history} change={change} />
          )}
          {tab === 3 && (
            <div className="panel">
              <b>Providers · {providers.length} รายการ</b>
              {providers.map((p) => (
                <p key={p.id}>
                  {p.name} ·{" "}
                  {rows.some((r) => r.provider === p.id)
                    ? fmt(
                        rows
                          .filter((r) => r.provider === p.id)
                          .reduce((s, r) => s + r.input + r.output, 0),
                      ) + " Tokens"
                    : "ยังไม่มียอดวันนี้"}
                </p>
              ))}
              <p>สถานะอ้างอิงการตั้งค่า T3 ไม่ได้ตรวจสอบการเข้าสู่ระบบ</p>
              <b>T3 statev2.sqlite · {status}</b>
              <p>ยอดหลักจากรอบที่จบแล้ว · ซิงก์ทุก 10 วินาที · {rows.length} เซสชันวันนี้</p>
              <b>Obsidian Vault · {notes.length} บันทึก</b>
              <p>~/Documents/T3-Brain</p>
              <b>Podman · t3-brain</b>
              <p>
                MCP tools · remember / recall / wiki_propose / wiki_lint /
                tokens_today
              </p>
            </div>
          )}
        </article>
      )}
    </main>
  );
}
