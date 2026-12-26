import writeExcelFile, { type Row } from "write-excel-file/node";
import { loadReport } from "@/lib/report";

export async function GET(request: Request) {
  const { title, headers, rows, t } = await loadReport(new URL(request.url).searchParams.get("group") ?? undefined);
  const heading = (value: string) => ({ value, fontWeight: "bold" as const, backgroundColor: "#EDF6F1" });
  const data: Row[] = [[heading(title)], headers.map(heading)];
  for (const [month, row] of rows) {
    data.push([month, row.count, ...[row.base, row.fees, row.total].map(n => ({
      value: n / 100, format: "#,##0.00",
    }))]);
  }
  data.push([], [t("reportNote")]);
  const file = await writeExcelFile(data, {
    columns: [24,18,28,24,24].map(width => ({ width })),
  }).toArrayBuffer();
  return new Response(file, { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": "attachment;filename=ekub.xlsx",
    "Cache-Control": "private,no-store",
  } });
}