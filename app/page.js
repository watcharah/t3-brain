"use client";
import Tokens from "./tokens";
import Wiki from "./wiki";
import { useEffect, useRef, useState } from "react";
import {
  Trash2,
  ChartColumn,
  BrainCircuit,
  House,
  Layers,
  Brain,
  Sun,
  Moon,
  Terminal,
  Boxes,
  Folder,
  X,
  ChevronRight,
  ChevronDown,
  Search,
  Check,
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
function Metrics({ row: r }) {
  const total = r.input + r.output;
  return (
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
  );
}
function Card({ row: r, open }) {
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
          <i className="online" />
          {r.historical ? "ใช้งานวันนี้" : "เปิดใช้งาน"}
        </small>
      </span>
      {!r.count ? (
        <span className="missing">{r.stale ? "รอซิงก์ข้อมูล" : "ยังไม่มียอดวันนี้"}</span>
      ) : (
        <Metrics row={r} />
      )}
      <ChevronRight size={15} />
    </button>
  );
}
function ProjectName({ context }) {
  return (
    <span className="project-name">
      <span aria-hidden="true">{context?.icon || <Folder size={15} />}</span>
      {context?.projectName || "ไม่ทราบโปรเจกต์"}
    </span>
  );
}

function ProjectFilter({ projects, total, active, onChange }) {
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const root = useRef(null);
  const trigger = useRef(null);
  const options = [
    { key: null, name: "ทุกโปรเจกต์", tokens: total },
    ...Array.from(projects, ([key, group]) => ({
      key,
      ...group,
      name: group.context?.projectName || "ไม่ทราบโปรเจกต์",
    })),
  ];
  const selected = options.find(item => item.key === active);
  const matches = options.filter(item =>
    item.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  useEffect(() => {
    if (!expanded) return;
    function outside(event) {
      if (!root.current.contains(event.target)) setExpanded(false);
    }
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [expanded]);

  function close() {
    setExpanded(false);
    trigger.current.focus({ preventScroll: true });
  }
  function choose(key) {
    onChange(key);
    close();
  }
  function navigate(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    } else if (event.key === "Enter" && event.target.tagName === "INPUT") {
      if (matches.length) choose(matches[0].key);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const items = [...root.current.querySelectorAll("input, .project-options button")];
      const index = items.indexOf(event.target);
      const step = event.key === "ArrowDown" ? 1 : -1;
      items[(index + step + items.length) % items.length].focus();
    }
  }
  function label(item) {
    return (
      <>
        {item.key === null ? (
          <span className="project-name"><Boxes size={16} />{item.name}</span>
        ) : (
          <ProjectName context={item.context} />
        )}
        <strong>{fmt(item.tokens)} <small>Tokens</small></strong>
      </>
    );
  }
  return (
    <div
      ref={root}
      className="project-filter"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setExpanded(false);
      }}
      onKeyDown={expanded ? navigate : undefined}
    >
      <button
        ref={trigger}
        className="project-trigger"
        aria-expanded={expanded}
        aria-label={`กรองตามโปรเจกต์ · ${selected.name} · ${fmt(selected.tokens)} Tokens`}
        onClick={() => {
          setQuery("");
          setExpanded(!expanded);
        }}
      >
        {label(selected)}
        <ChevronDown size={18} />
      </button>
      {expanded && (
        <div className="project-menu">
          <label>
            <Search size={17} />
            <input
              autoFocus
              type="search"
              aria-label="ค้นหาโปรเจกต์"
              placeholder="ค้นหาโปรเจกต์"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
          </label>
          <div className="project-options">
            {matches.map(item => (
              <button
                key={item.key ?? "all"}
                aria-pressed={active === item.key}
                onClick={() => choose(item.key)}
              >
                {label(item)}
                {active === item.key && <Check size={16} />}
              </button>
            ))}
            {!matches.length && <p role="status">ไม่พบโปรเจกต์</p>}
          </div>
        </div>
      )}
    </div>
  );
}

const stamp = value => new Date(value).toLocaleString("th-TH", {
  timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short",
});

function ThreadDetails({ row }) {
  return (
    <div className="thread-details">
      <p>สร้างเมื่อ {stamp(row.createdAt)}<br />
        ใช้งานล่าสุด {row.lastUsed ? stamp(row.lastUsed) : "ไม่มีข้อมูล"}
        {row.context.deletedAt && <><br />ลบเธรดเมื่อ {stamp(row.context.deletedAt)}</>}
        {row.context.projectDeletedAt && <><br />ลบโปรเจกต์เมื่อ {stamp(row.context.projectDeletedAt)}</>}
      </p>
      <h3>ประวัติชื่อที่บันทึกไว้</h3>
      {row.names.length ? row.names.map((name, i) => (
        <p key={i}><small>{stamp(name.observedAt)}</small>{name.title}</p>
      )) : <p>ไม่มีชื่อเดิมที่บันทึกไว้</p>}
      <h3>การใช้งานรายวัน · {row.turns} รอบ</h3>
      {row.items.map((item, i) => (
        <p key={i}>
          <small>{item.day} · {item.providerName} · {item.model}</small>
          {fmt(item.input + item.output)} Tokens · {item.turns} รอบ
          {item.partial ? " (ข้อมูลบางส่วน)" : ""}<br />
          Input {fmt(item.input)} · Cache {fmt(item.cache)} · Output {fmt(item.output)}
        </p>
      ))}
      {!row.turns && <p>ไม่มีข้อมูล Token</p>}
    </div>
  );
}

function RemoveThread({ row, onRemoved }) {
  const dialog = useRef(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const title = row.context.threadTitle || "ไม่มีชื่อเธรด";
  async function remove() {
    setPending(true);
    setError(false);
    try {
      const res = await fetch("/api", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "deleteThreadHistory", id: row.id }),
      });
      if (!res.ok && res.status !== 404) throw Error();
      dialog.current?.close();
      onRemoved(row.id);
    } catch {
      setError(true);
      setPending(false);
    }
  }
  return (
    <>
      <button
        className="remove-thread"
        aria-label={`ลบประวัติ ${title} · ${row.id.slice(-6)}`}
        title="ลบประวัติเธรด"
        onClick={() => {
          setError(false);
          dialog.current.showModal();
        }}
      >
        <Trash2 size={17} />
      </button>
      <dialog
        ref={dialog}
        className="remove-dialog"
        aria-labelledby={`remove-${row.id}`}
        onCancel={event => { if (pending) event.preventDefault(); }}
      >
        <h2 id={`remove-${row.id}`}>ลบประวัติเธรดนี้ไหม?</h2>
        <ProjectName context={row.context} />
        <strong>{title}</strong>
        <small>{stamp(row.lastUsed || row.createdAt)} · {row.id.slice(-6)}</small>
        <p>ประวัติชื่อและยอดใช้งานของเธรดนี้จะถูกลบจากประวัติ T3 Brain อย่างถาวร และจะไม่เก็บเพิ่มอีก</p>
        <p>เธรดใน T3 Code และยอด Token ในหน้าวันนี้ยังอยู่เหมือนเดิม</p>
        {error && <p role="alert">ลบประวัติไม่สำเร็จ โปรดลองอีกครั้ง</p>}
        <div>
          <button disabled={pending} onClick={() => dialog.current.close()}>ยกเลิก</button>
          <button disabled={pending} onClick={remove}>{pending ? "กำลังลบ…" : "ยืนยันการลบ"}</button>
        </div>
      </dialog>
    </>
  );
}

function Sessions({ rows, providers }) {
  const [past, setPast] = useState(false);
  const [archive, setArchive] = useState(null);
  const removed = useRef(new Set());
  function onRemoved(id) {
    removed.current.add(id);
    setArchive(current => ({
      ...current, records: current.records.filter(row => row.id !== id),
    }));
  }
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!past) return;
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch("/api?threads", { signal: controller.signal });
        if (!res.ok) throw Error();
        const data = await res.json();
        setArchive({ ...data, records: data.records.filter(row => !removed.current.has(row.id)) });
        setFailed(Date.now() - Date.parse(data.updated) > 60000);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    const timer = setInterval(() => { if (!document.hidden) load(); }, 10000);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, [past]);
  return (
    <>
      <div className="session-period" role="group" aria-label="ช่วงเวลา">
        <button aria-pressed={!past} onClick={() => setPast(false)}>วันนี้</button>
        <button aria-pressed={past} onClick={() => setPast(true)}>ประวัติเธรด</button>
      </div>
      {past && failed && <p role="status">ซิงก์ประวัติไม่ได้ ข้อมูลอาจไม่เป็นปัจจุบัน</p>}
      {past && !archive ? (!failed && <p>กำลังโหลดประวัติ…</p>) : (
        <SessionList key={String(past)} rows={past ? archive.records : rows} providers={providers} past={past} onRemoved={onRemoved} />
      )}
    </>
  );
}

function SessionList({ rows, providers, past, onRemoved }) {
  const [filter, setFilter] = useState(null);
  const projects = new Map();
  const projectKey = (r) => r.context?.projectId ?? "unknown";
  let total = 0;
  for (const r of rows) {
    const key = projectKey(r);
    if (!projects.has(key)) projects.set(key, { context: r.context, tokens: 0 });
    projects.get(key).tokens += r.input + r.output;
    total += r.input + r.output;
  }
  const active = projects.has(filter) ? filter : null;
  if (!rows.length) return <p>{past ? "ยังไม่มีประวัติเธรด" : "ยังไม่มีเซสชันวันนี้"}</p>;
  return (
    <>
      <p>{past ? "ทุกวัน · รวมทุกเซสชันในแต่ละเธรด" : "เฉพาะรอบที่จบแล้วตามเวลาไทย"} · Cache นับรวมใน Input แล้ว</p>
      <ProjectFilter projects={projects} total={total} active={active} onChange={setFilter} />
      {rows.filter(r => active === null || projectKey(r) === active).map(r => (
        <div className="session-row" key={r.id}>
        <details className={past ? "session archived-thread" : "session"}>
          <summary>
            <ProjectName context={r.context} />
            <small>{past ? stamp(r.lastUsed || r.createdAt) : time(r.time) + " · " + r.id.slice(-6)} <ChevronRight size={15} /></small>
            <strong>
              {r.context?.threadTitle || "ไม่มีชื่อเธรด"}
              {r.context?.deletedAt && <span className="deleted-label">ลบแล้ว</span>}
              {r.context?.projectDeletedAt && <span className="deleted-label">ลบโปรเจกต์แล้ว</span>}
            </strong>
            <small>{past
              ? [...new Set(r.items.map(item => item.providerName + " · " + item.model))].join(" / ") || "ไม่มีข้อมูล Token"
              : (providers.find(p => p.id === r.provider)?.name || r.provider) + " · " + r.model}</small>
            {r.turns > 0 && <span className="session-metrics"><Metrics row={r} /></span>}
          </summary>
          {past ? <ThreadDetails row={r} /> : <p>{r.turns} รอบ {r.partial && "(ข้อมูลบางส่วน)"} · Input {fmt(r.input)} · Cached input {fmt(r.cache)} · Output {fmt(r.output)}<br />Session ID · {r.id}</p>}
        </details>
        {past && <RemoveThread row={r} onRemoved={onRemoved} />}
        </div>
      ))}
    </>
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
    [status, mark] = useState("…");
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
        stale: status !== "Live",
        count: sessions.length,
        input: total("input"),
        output: total("output"),
        cache: total("cache"),
      };
    }),
    gap = Math.min(115, 550 / (shown.length || 1));
  return (
    <main className={light ? "light" : ""}>
      <header>
        <b>
          <BrainCircuit size={29} />
          T3 Brain
        </b>
        <nav aria-label="เมนูหลัก">
          {tabs.map((s, i) => {
            const Icon = icons[i];
            return (
              <button
                key={s}
                aria-current={tab === i ? "page" : undefined}
                className={tab === i ? "active" : ""}
                onClick={(e) => {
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
          {tab === 1 && <Sessions rows={rows} providers={providers} />}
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
