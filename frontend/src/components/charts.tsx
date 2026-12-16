"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, LabelList, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const ACCENT = "var(--primary)";
const tick = { fontSize: 12, fill: "var(--muted-foreground)" };
const tooltip = {
  contentStyle: { borderRadius: 12, border: "1px solid var(--border)", boxShadow: "var(--shadow-float)", fontSize: 13, padding: "8px 12px" },
  itemStyle: { color: "var(--foreground)", padding: 0 },
  labelStyle: { color: "var(--muted-foreground)" },
};
type Row = { label: string; value: number };
type Props = { rows: Row[]; name: string; format?: (n: number) => string; height?: number };

/** Screen readers get the numbers as a table instead of the drawing. */
function Chart({ rows, name, format = String, children }: Props & { children: React.ReactNode }) {
  return (
    <div className="px-5 pb-5">
      <div aria-hidden>{children}</div>
      {/* Hidden through a wrapper, because a table ignores a fixed height and would stretch the page. */}
      <div className="sr-only"><table>
        <caption>{name}</caption>
        <tbody>{rows.map((r, i) => <tr key={i}><th scope="row">{r.label}</th><td>{format(r.value)}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}

/** Change over time. The y-axis fits the data, because small changes matter here. */
export function Trend(props: Props) {
  const { rows, name, format = String, height = 200 } = props;
  return (
    <Chart {...props}>
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} accessibilityLayer={false}>
          <defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--sage)" stopOpacity={0.45} /><stop offset="100%" stopColor="var(--sage)" stopOpacity={0} /></linearGradient></defs>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} interval="preserveStartEnd" minTickGap={60} />
          <YAxis axisLine={false} tickLine={false} tick={tick} width={52} tickCount={4} domain={["auto", "auto"]} tickFormatter={format} />
          <Tooltip {...tooltip} cursor={{ stroke: "var(--muted-foreground)", strokeDasharray: "3 3" }} formatter={(v) => [format(Number(v)), name]} />
          <Area dataKey="value" type="monotone" stroke={ACCENT} strokeWidth={2} fill="url(#trend-fill)" activeDot={{ r: 4, stroke: "var(--card)", strokeWidth: 2 }} animationDuration={700} />
        </AreaChart>
      </ResponsiveContainer>
    </Chart>
  );
}

/** `line` draws one number across the chart to compare the columns with. */
export function Columns(props: Props & { line?: number }) {
  const { rows, name, format = String, height = 200, line } = props;
  return (
    <Chart {...props}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={rows} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" axisLine={false} tickLine={false} tick={tick} interval="equidistantPreserveStart" minTickGap={16} />
          <YAxis axisLine={false} tickLine={false} tick={tick} width={48} tickCount={4} allowDecimals={false} tickFormatter={format} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--subtle)" }} formatter={(v) => [format(Number(v)), name]} />
          {line !== undefined && <ReferenceLine y={line} stroke="var(--foreground)" strokeDasharray="4 4" ifOverflow="extendDomain" />}
          <Bar dataKey="value" fill={ACCENT} maxBarSize={22} radius={[6, 6, 0, 0]} activeBar={{ fill: "var(--moss)" }} animationDuration={600} />
        </BarChart>
      </ResponsiveContainer>
    </Chart>
  );
}

export function Bars(props: Props) {
  const { rows, name, format = String } = props;
  return (
    <Chart {...props}>
      <ResponsiveContainer width="100%" height={rows.length * 30}>
        <BarChart data={rows} layout="vertical" margin={{ left: 0, right: 52, top: 0, bottom: 0 }} accessibilityLayer={false}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" width={100} axisLine={false} tickLine={false} tick={{ ...tick, fill: "var(--foreground)", fontSize: 13 }} interval={0} />
          <Tooltip {...tooltip} cursor={{ fill: "var(--subtle)" }} formatter={(v) => [format(Number(v)), name]} />
          <Bar dataKey="value" fill={ACCENT} barSize={12} radius={[0, 6, 6, 0]} animationDuration={600}>
            <LabelList dataKey="value" position="right" formatter={(v) => format(Number(v))} style={{ fontSize: 12, fill: "var(--foreground)", fontFamily: "var(--font-mono)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Chart>
  );
}
