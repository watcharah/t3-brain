import { useState } from "react";

const fmt = (n) => n.toLocaleString("en-US");
const dateLabel = new Intl.DateTimeFormat("th-TH-u-ca-gregory", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Bangkok",
});
const colors = ["#947bfa", "#3cbda6", "#ff986b", "#52aafa", "#e87cbd"];
const total = (r) => r.input + r.output;

export default function Tokens({ daily, providers, status }) {
  const [filter, setFilter] = useState("");
  const names = new Map(providers.map((p) => [p.id, p.name]));
  for (const d of daily)
    for (const { provider } of d.items)
      if (!names.has(provider)) names.set(provider, provider);
  const ids = [...names.keys()];
  const days = daily
    .map(({ date, items }) => {
      const rows = items
        .filter((r) => !filter || r.provider === filter)
        .sort((a, b) => total(b) - total(a));
      return { date, rows, sum: rows.reduce((s, r) => s + total(r), 0) };
    })
    .filter((d) => d.rows.length);
  const peak = Math.max(1, ...days.map((d) => d.sum));
  return (
    <section className="tokens">
      <div className="token-filter">
        <div>
          <small>รวม {days.length} วันที่มีข้อมูล</small>
          <strong>{fmt(days.reduce((s, d) => s + d.sum, 0))}</strong>
        </div>
        <select
          aria-label="เลือก Provider"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">ทุก Provider</option>
          {ids.map((id) => (
            <option key={id} value={id}>
              {names.get(id)}
            </option>
          ))}
        </select>
      </div>
      <p>ตามเวลาไทย · Input รวม Cache แล้ว · เฉพาะรอบที่จบและรายงานยอด</p>
      {status !== "Live" && (
        <p>{status === "…" ? "กำลังโหลด…" : "ข้อมูลอาจยังไม่อัปเดต"}</p>
      )}
      {!days.length && status === "Live" && <p>ยังไม่มีข้อมูลการใช้ Token</p>}
      {days.map(({ date, rows, sum }) => (
        <section className="panel" key={date}>
          <div className="day-title">
            <time dateTime={date}>{dateLabel.format(new Date(date))}</time>
            <strong>{fmt(sum)}</strong>
          </div>
          <div className="day-bar" aria-hidden="true">
            {rows.map((r) => (
              <i
                key={r.provider}
                style={{
                  width: (100 * total(r)) / peak + "%",
                  background: colors[ids.indexOf(r.provider) % colors.length],
                }}
              />
            ))}
          </div>
          <table>
            <thead>
              <tr>
                <th>Provider</th>
                <th>Input</th>
                <th>Output</th>
                <th>รวม</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.provider}>
                  <th scope="row">
                    <i
                      style={{
                        background:
                          colors[ids.indexOf(r.provider) % colors.length],
                      }}
                    />
                    {names.get(r.provider)}
                    {r.partial && <small>ข้อมูลบางส่วน</small>}
                  </th>
                  <td>{fmt(r.input)}</td>
                  <td>{fmt(r.output)}</td>
                  <td>{fmt(total(r))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </section>
  );
}
