import { useState, useMemo, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import Markdown from "react-markdown";
import {
  Plus,
  ExternalLink,
  Search,
  Network,
  BookOpen,
  History,
  Folder,
  Inbox,
} from "lucide-react";
const Graph = dynamic(() => import("react-force-graph-2d"), { ssr: false });
const views = ["Knowledge", "Brain Graph", "Timeline", "Projects", "Review"];
const icons = [BookOpen, Network, History, Folder, Inbox];
function MapView({ notes, open }) {
  const wrap = useRef(),
    [width, resize] = useState(300);
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => resize(e.contentRect.width));
    observer.observe(wrap.current);
    return () => observer.disconnect();
  }, []);
  const data = useMemo(() => {
    const nodes = notes.map((n) => ({
      id: n.id,
      name: n.title,
      folder: n.folder,
    }));
    const links = notes
      .flatMap((n) =>
        n.links.map((l) => ({
          source: n.id,
          target: notes.find((x) => x.title === l || x.id === l + ".md")?.id,
        })),
      )
      .filter((l) => l.target);
    return { nodes, links };
  }, [notes]);
  return (
    <div ref={wrap} className="graph">
      <Graph
        width={width}
        height={360}
        graphData={data}
        nodeAutoColorBy="folder"
        linkColor={() => "#8978d7"}
        onNodeClick={(n) => open(n.id)}
        nodeLabel={() => ""}
        nodeCanvasObjectMode={() => "after"}
        nodeCanvasObject={(n, ctx, scale) => {
          ctx.font = 12 / scale + "px Inter";
          ctx.fillStyle = "#eceaff";
          ctx.textAlign = "center";
          ctx.fillText(n.name, n.x, n.y + 5 + 14 / scale);
        }}
      />
    </div>
  );
}
export default function Wiki({ notes, history, change }) {
  const [view, show] = useState(0),
    [q, query] = useState(""),
    [project, choose] = useState(""),
    [edit, setEdit] = useState(null),
    [selected, select] = useState(""),
    [matches, rank] = useState(null),
    [busy, wait] = useState(false);
  const inbox = notes.filter((n) => n.folder === "00-Inbox");
  const published = notes.filter((n) => n.folder !== "00-Inbox");
  const list = view === 4 ? inbox : published;
  const filtered = matches
    ? matches.map((id) => published.find((n) => n.id === id)).filter(Boolean)
    : list.filter(
        (n) =>
          (!project || n.project === project) &&
          [n.title, n.project, n.body]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase()),
      );
  function reset(i) {
    show(i);
    query("");
    choose("");
    rank(null);
    select("");
    setEdit(null);
  }
  function open(id) {
    reset(0);
    select(id);
  }
  async function semantic() {
    wait(true);
    try {
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "semantic", query: q }),
      });
      if (!r.ok) throw Error();
      rank((await r.json()).map((n) => n.id));
    } catch {
      alert("ค้นหาตามความหมายไม่ได้ กรุณาตรวจโมเดลในเครื่อง");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="wiki">
      <div className="tools">
        {views.map((v, i) => {
          const Icon = icons[i];
          return (
            <button key={v} aria-pressed={view === i} onClick={() => reset(i)}>
              <Icon size={15} />
              {v}
              {i === 4 ? " " + inbox.length : ""}
            </button>
          );
        })}
      </div>
      {view === 2 ? (
        history.map((line, i) => <p key={i}>{line.slice(2)}</p>)
      ) : view === 1 ? (
        <>
          <MapView notes={published} open={open} />
          <p>เลือกจุดเพื่อเปิดหน้า · ลากเพื่อจัดตำแหน่ง</p>
        </>
      ) : (
        <>
          {view === 3 && (
            <div className="tools">
              {[...new Set(published.map((n) => n.project))].map((p) => (
                <button
                  key={p}
                  aria-pressed={p === project}
                  onClick={() => choose(p === project ? "" : p)}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
          {view === 0 && !edit && (
            <>
              <div className="tools">
                <input
                  placeholder="ค้นหาความจำ"
                  value={q}
                  onChange={(e) => {
                    query(e.target.value);
                    rank(null);
                    select("");
                  }}
                />
                <button disabled={!q.trim() || busy} onClick={semantic}>
                  <Search size={15} />
                  {busy ? "กำลังค้นหา…" : "ตามความหมาย"}
                </button>
                <button className="primary" onClick={() => setEdit({})}>
                  <Plus size={15} />
                  เพิ่มหน้า
                </button>
              </div>
              {matches && <small>เรียงตามความใกล้เคียงทางความหมาย</small>}
            </>
          )}
          {edit ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await change({
                    ...Object.fromEntries(new FormData(e.currentTarget)),
                    id: edit.id,
                    version: edit.version,
                  })
                )
                  reset(0);
              }}
            >
              {edit.id ? (
                <b>{edit.title}</b>
              ) : (
                <>
                  <input required name="title" placeholder="ชื่อหน้า" />
                  <select name="category" defaultValue="03-Knowledge">
                    {[
                      "01-Profile",
                      "02-Projects",
                      "03-Knowledge",
                      "04-Sessions",
                      "05-Decisions",
                      "06-Sources",
                    ].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </>
              )}
              <input
                required
                name="project"
                defaultValue={edit.project || "Global"}
                placeholder="ชื่อโปรเจกต์"
              />
              <textarea
                name="body"
                rows={9}
                required
                defaultValue={edit.body}
                placeholder="Markdown และ [[ลิงก์]]"
              />
              <div className="tools">
                <button className="primary">บันทึก</button>
                <button type="button" onClick={() => setEdit(null)}>
                  ยกเลิก
                </button>
              </div>
            </form>
          ) : (
            <>
              {selected && <button onClick={() => select("")}>← ทุกหน้า</button>}
              {!filtered.length && (
                <p>{view === 4 ? "ไม่มีข้อเสนอรอตรวจทาน" : "ไม่พบหน้า"}</p>
              )}
              {filtered
                .filter((n) => !selected || selected === n.id)
                .map((n) => (
                  <section className="panel" key={n.id}>
                    <small>
                      {n.project} · {n.category || n.folder}
                    </small>
                    <h2>{n.proposedTitle || n.title}</h2>
                    {n.target && (
                      <details>
                        <summary>เทียบกับหน้าปัจจุบัน · {n.target}</summary>
                        <p>{published.find((x) => x.id === n.target)?.body}</p>
                      </details>
                    )}
                    <Markdown
                      components={{
                        img: () => null,
                        a: ({ children, href }) => (
                          <a href={href} target="_blank" rel="noreferrer">
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {n.body.replace(
                        /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,
                        (_, path, label) => label || path.split("/").pop(),
                      )}
                    </Markdown>
                    <div className="tools">
                      {[...new Set(n.links)].map((l) => {
                        const to = published.find(
                          (x) => x.title === l || x.id === l + ".md",
                        );
                        return (
                          <button
                            key={l}
                            disabled={!to}
                            onClick={() => open(to.id)}
                          >
                            ↗ {to?.title || l}
                          </button>
                        );
                      })}
                    </div>
                    <div className="tools">
                      <a
                        href={
                          "obsidian://open?vault=T3-Brain&file=" +
                          encodeURIComponent(n.id)
                        }
                      >
                        <ExternalLink size={14} /> Obsidian
                      </a>
                      {view === 4 && (
                        <button
                          className="primary"
                          onClick={() =>
                            change({
                              action: "approve",
                              id: n.id,
                              version: n.version,
                            })
                          }
                        >
                          อนุมัติ
                        </button>
                      )}
                      {/^(00-Inbox|01-Profile|02-Projects|03-Knowledge|04-Sessions|05-Decisions)$/.test(
                        n.folder,
                      ) && (
                        <>
                          <button onClick={() => setEdit(n)}>แก้ไข</button>
                          <button
                            onClick={() =>
                              confirm("ลบ " + n.title + "?") &&
                              change({
                                action: "delete",
                                id: n.id,
                                version: n.version,
                              })
                            }
                          >
                            {view === 4 ? "ปฏิเสธ" : "ลบ"}
                          </button>
                        </>
                      )}
                    </div>
                  </section>
                ))}
            </>
          )}
        </>
      )}
    </div>
  );
}
