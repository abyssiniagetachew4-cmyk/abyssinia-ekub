import Link from "next/link";
import { Download } from "lucide-react";
import { loadReport } from "@/lib/report";

export default async function Reports({ searchParams }: PageProps<"/reports">) {
  const { t, format, groups, selected, rows, headers, title, overall } =
    await loadReport((await searchParams).group);
  const money = (n: number) => format.number(n / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return <div className="overview">
    <header>
      <h1>{t("reports")}</h1>
      {!!overall.count && <a className="primary" href={"/reports/export" + (selected ? "?group=" + encodeURIComponent(selected.id) : "")}>
        <Download/>{t("excel")}
      </a>}
    </header>
    {!!groups.length && <nav className="scopes" aria-label={t("reports")}>
      <Link aria-current={!selected} href="/reports">{t("personal")}</Link>
      {groups.map(g => <Link key={g.id} aria-current={selected?.id === g.id}
        href={{ pathname: "/reports", query: { group: g.id } }}>{g.name}</Link>)}
    </nav>}
    <section className="recent">
      <h2>{title}</h2>
      <p>{t("reportNote")}</p>
      {!overall.count ? <p>{t("noReceipts")}</p> : <div className="reportScroll" tabIndex={0}>
        <table aria-label={title}>
          <thead><tr>{headers.map(h => <th scope="col" key={h}>{h}</th>)}</tr></thead>
          <tbody>{rows.map(([month,r]) => <tr key={month}>
            <th scope="row">{month}</th><td>{r.count}</td>
            <td>{money(r.base)}</td><td>{money(r.fees)}</td><td>{money(r.total)}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    </section>
  </div>;
}