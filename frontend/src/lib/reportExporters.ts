import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type {
  DiscoveryCard,
  RegressionResult,
  ScenarioSimulationResult,
} from "./api";

export interface FormalReportPayload {
  datasetId: string;
  modelType: "pooled_ols" | "fixed_effects";
  regression: RegressionResult | null;
  scenario: ScenarioSimulationResult | null;
  discoveries?: DiscoveryCard[];
  scope?: "full" | "model" | "scenario";
}

function formatPVal(p: number | string | null | undefined): string {
  if (p === null || p === undefined) return "N/A";
  const num = typeof p === "string" ? parseFloat(p) : p;
  if (isNaN(num)) return String(p);
  if (num === 0 || num < 0.001) return "p < 0.001";
  return num.toFixed(4);
}

function getSigStars(p: number): string {
  if (p < 0.001) return "***";
  if (p < 0.01) return "**";
  if (p < 0.05) return "*";
  return "NS";
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportResearchPdf(payload: FormalReportPayload) {
  const {
    datasetId,
    modelType,
    regression,
    scenario,
    discoveries = [],
    scope = "full",
  } = payload;

  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 42;

  // Header Banner
  doc.setFillColor(76, 29, 149);
  doc.rect(0, 0, pageWidth, 68, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  const titleMap = {
    full: "DELTASCOPE Research Intelligence Dossier",
    model: "DELTASCOPE Econometric Parameter Report",
    scenario: "DELTASCOPE Multi-Horizon Policy Forecast Report",
  };
  doc.text(titleMap[scope], 40, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text(
    `Dataset: ${datasetId}   |   Generated: ${new Date().toISOString().slice(0, 10)}`,
    40,
    50
  );

  y = 92;
  doc.setTextColor(30, 27, 75);

  if ((scope === "full" || scope === "model") && regression) {
    const frameworkLabel =
      modelType === "fixed_effects"
        ? "Country Fixed Effects (Within-Estimator, HC1)"
        : "Pooled Ordinary Least Squares (Pooled OLS, HC1)";
    const diag = regression.diagnostics;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("1. Econometric Specification & Parameter Estimates", 40, y);
    y += 16;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(75, 85, 99);
    doc.text(
      `Estimator: ${frameworkLabel}  |  Target (Y): ${regression.target_variable}  |  N = ${regression.n_observations}`,
      40,
      y
    );
    y += 14;
    doc.text(
      `R² = ${regression.r_squared}  |  Adj. R² = ${regression.adj_r_squared}  |  F = ${regression.f_stat} (${formatPVal(regression.f_pvalue)})  |  DW = ${diag?.durbin_watson ?? "N/A"}  |  JB = ${diag?.jarque_bera_stat ?? "N/A"}`,
      40,
      y
    );
    y += 12;

    const rows = regression.coefficients.map((c) => [
      c.variable,
      c.coefficient.toFixed(4),
      `(${c.std_err.toFixed(4)})`,
      c.t_stat.toFixed(3),
      formatPVal(c.p_value),
      `[${c.conf_lower.toFixed(3)}, ${c.conf_upper.toFixed(3)}]`,
      diag?.vif?.[c.variable] !== undefined ? diag.vif[c.variable].toFixed(2) : "-",
      getSigStars(c.p_value),
    ]);

    autoTable(doc, {
      startY: y,
      head: [["Variable", "Beta", "HC1 SE", "t-stat", "p-value", "95% CI", "VIF", "Sig."]],
      body: rows,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [76, 29, 149], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [250, 248, 255] },
      margin: { left: 40, right: 40 },
    });

    y = (doc as any).lastAutoTable.finalY + 14;
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(
      "Notes: HC1 heteroskedasticity-robust standard errors in parentheses. *** p < 0.001, ** p < 0.01, * p < 0.05.",
      40,
      y
    );
    y += 22;
  }

  if ((scope === "full" || scope === "scenario") && scenario && scenario.series) {
    if (y > 640) {
      doc.addPage();
      y = 48;
    }

    doc.setTextColor(30, 27, 75);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(
      `${scope === "scenario" ? "1" : "2"}. Multi-Horizon Policy Projection (${scenario.time_horizon})`,
      40,
      y
    );
    y += 16;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(75, 85, 99);
    doc.text(
      `Target (Y): ${scenario.target_variable}  |  Policy Lever (X): ${scenario.policy_variable} (${scenario.policy_delta_pct >= 0 ? "+" : ""}${scenario.policy_delta_pct}%)  |  Elasticity = ${scenario.elasticity_coefficient}`,
      40,
      y
    );
    y += 12;

    const sRows = scenario.series.years.map((yr, idx) => {
      const base = scenario.series.baseline_values[idx] ?? 0;
      const scen = scenario.series.scenario_values[idx] ?? 0;
      const low = scenario.series.uncertainty_lower[idx] ?? 0;
      const high = scenario.series.uncertainty_upper[idx] ?? 0;
      const diff = scen - base;
      return [
        String(yr),
        base.toLocaleString(undefined, { maximumFractionDigits: 2 }),
        scen.toLocaleString(undefined, { maximumFractionDigits: 2 }),
        `${diff >= 0 ? "+" : ""}${diff.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
        `[${low.toLocaleString(undefined, { maximumFractionDigits: 1 })}, ${high.toLocaleString(undefined, { maximumFractionDigits: 1 })}]`,
      ];
    });

    autoTable(doc, {
      startY: y,
      head: [["Year", "Baseline Organic", "Policy Scenario", "Net Effect", "95% Uncertainty Band"]],
      body: sRows,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: "bold" },
      alternateRowStyles: { fillColor: [236, 253, 245] },
      margin: { left: 40, right: 40 },
    });

    y = (doc as any).lastAutoTable.finalY + 14;
    doc.setFontSize(8);
    doc.setTextColor(146, 64, 14);
    const wrappedDisclaimer = doc.splitTextToSize(
      scenario.scientific_disclaimer ||
        "SCIENTIFIC ADVISORY: Scenario projections are exploratory policy simulations and do not constitute guaranteed forecasts.",
      pageWidth - 80
    );
    doc.text(wrappedDisclaimer, 40, y);
    y += wrappedDisclaimer.length * 10 + 16;
  }

  if (scope === "full" && discoveries.length > 0) {
    if (y > 660) {
      doc.addPage();
      y = 48;
    }
    doc.setTextColor(30, 27, 75);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text("3. Empirical Discoveries & Evidence Summary", 40, y);
    y += 14;

    const dRows = discoveries.slice(0, 6).map((d) => [
      d.category.toUpperCase(),
      d.title,
      `${d.evidence.method}: ${d.evidence.calculated_value} (${formatPVal(d.evidence.p_value)})`,
    ]);

    autoTable(doc, {
      startY: y,
      head: [["Category", "Finding", "Statistical Evidence"]],
      body: dRows,
      styles: { fontSize: 8.5, cellPadding: 4 },
      headStyles: { fillColor: [109, 40, 217], textColor: 255, fontStyle: "bold" },
      margin: { left: 40, right: 40 },
    });
  }

  const suffix =
    scope === "scenario"
      ? `forecast_${scenario?.time_horizon || "projection"}`
      : scope === "model"
      ? `${modelType}_model`
      : "research_dossier";
  doc.save(`DELTASCOPE_${suffix}_${datasetId}.pdf`);
}

function makeDocxTable(headers: string[], rows: string[][]): Table {
  const doubleTop = { style: BorderStyle.DOUBLE, size: 8, color: "111827" };
  const singleMid = { style: BorderStyle.SINGLE, size: 4, color: "111827" };
  const lightRow = { style: BorderStyle.SINGLE, size: 2, color: "E5E7EB" };

  const headerRow = new TableRow({
    tableHeader: true,
    children: headers.map(
      (h) =>
        new TableCell({
          borders: { top: doubleTop, bottom: singleMid, left: { style: BorderStyle.NONE }, right: { style: BorderStyle.NONE } },
          children: [
            new Paragraph({
              children: [new TextRun({ text: h, bold: true, size: 20 })],
            }),
          ],
        })
    ),
  });

  const bodyRows = rows.map(
    (r, idx) =>
      new TableRow({
        children: r.map(
          (val) =>
            new TableCell({
              borders: {
                top: { style: BorderStyle.NONE },
                bottom: idx === rows.length - 1 ? doubleTop : lightRow,
                left: { style: BorderStyle.NONE },
                right: { style: BorderStyle.NONE },
              },
              children: [
                new Paragraph({
                  children: [new TextRun({ text: val, size: 19 })],
                }),
              ],
            })
        ),
      })
  );

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  });
}

export async function exportResearchWord(payload: FormalReportPayload) {
  const {
    datasetId,
    modelType,
    regression,
    scenario,
    discoveries = [],
    scope = "full",
  } = payload;

  const children: (Paragraph | Table)[] = [];

  const titleMap = {
    full: "DELTASCOPE Research Intelligence Dossier",
    model: "DELTASCOPE Econometric Parameter Report",
    scenario: "DELTASCOPE Multi-Horizon Policy Forecast Report",
  };

  children.push(
    new Paragraph({
      text: titleMap[scope],
      heading: HeadingLevel.HEADING_1,
      alignment: AlignmentType.LEFT,
    }),
    new Paragraph({
      children: [
        new TextRun({ text: "Dataset ID: ", bold: true, size: 20 }),
        new TextRun({ text: `${datasetId}    |    `, size: 20 }),
        new TextRun({ text: "Generated: ", bold: true, size: 20 }),
        new TextRun({ text: new Date().toISOString().slice(0, 10), size: 20 }),
      ],
      spacing: { after: 240 },
    })
  );

  if ((scope === "full" || scope === "model") && regression) {
    const frameworkLabel =
      modelType === "fixed_effects"
        ? "Country Fixed Effects (Within-Estimator, HC1)"
        : "Pooled Ordinary Least Squares (Pooled OLS, HC1)";
    const diag = regression.diagnostics;

    children.push(
      new Paragraph({
        text: "1. Econometric Specification & Parameter Estimates",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Estimator: ${frameworkLabel} | Target (Y): ${regression.target_variable} | N = ${regression.n_observations} | R² = ${regression.r_squared} | Adj. R² = ${regression.adj_r_squared} | F = ${regression.f_stat} (${formatPVal(regression.f_pvalue)}) | DW = ${diag?.durbin_watson ?? "N/A"}`,
            size: 20,
          }),
        ],
        spacing: { after: 160 },
      }),
      makeDocxTable(
        ["Variable", "Beta", "HC1 SE", "t-stat", "p-value", "95% CI", "VIF", "Sig."],
        regression.coefficients.map((c) => [
          c.variable,
          c.coefficient.toFixed(4),
          `(${c.std_err.toFixed(4)})`,
          c.t_stat.toFixed(3),
          formatPVal(c.p_value),
          `[${c.conf_lower.toFixed(3)}, ${c.conf_upper.toFixed(3)}]`,
          diag?.vif?.[c.variable] !== undefined ? diag.vif[c.variable].toFixed(2) : "-",
          getSigStars(c.p_value),
        ])
      ),
      new Paragraph({
        children: [
          new TextRun({
            text: "Notes: HC1 heteroskedasticity-robust standard errors in parentheses. *** p < 0.001, ** p < 0.01, * p < 0.05.",
            italics: true,
            size: 18,
          }),
        ],
        spacing: { before: 100, after: 240 },
      })
    );
  }

  if ((scope === "full" || scope === "scenario") && scenario && scenario.series) {
    children.push(
      new Paragraph({
        text: `${scope === "scenario" ? "1" : "2"}. Multi-Horizon Policy Projection (${scenario.time_horizon})`,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 120 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Target (Y): ${scenario.target_variable} | Policy Lever (X): ${scenario.policy_variable} (${scenario.policy_delta_pct >= 0 ? "+" : ""}${scenario.policy_delta_pct}%) | Empirical Elasticity = ${scenario.elasticity_coefficient}`,
            size: 20,
          }),
        ],
        spacing: { after: 160 },
      }),
      makeDocxTable(
        ["Year", "Baseline Organic", "Policy Scenario", "Net Effect", "95% Uncertainty Band"],
        scenario.series.years.map((yr, idx) => {
          const base = scenario.series.baseline_values[idx] ?? 0;
          const scen = scenario.series.scenario_values[idx] ?? 0;
          const low = scenario.series.uncertainty_lower[idx] ?? 0;
          const high = scenario.series.uncertainty_upper[idx] ?? 0;
          const diff = scen - base;
          return [
            String(yr),
            base.toLocaleString(undefined, { maximumFractionDigits: 2 }),
            scen.toLocaleString(undefined, { maximumFractionDigits: 2 }),
            `${diff >= 0 ? "+" : ""}${diff.toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
            `[${low.toLocaleString(undefined, { maximumFractionDigits: 1 })}, ${high.toLocaleString(undefined, { maximumFractionDigits: 1 })}]`,
          ];
        })
      ),
      new Paragraph({
        children: [
          new TextRun({
            text:
              scenario.scientific_disclaimer ||
              "SCIENTIFIC ADVISORY: Scenario projections are exploratory policy simulations and do not constitute guaranteed forecasts.",
            italics: true,
            size: 18,
          }),
        ],
        spacing: { before: 100, after: 240 },
      })
    );
  }

  if (scope === "full" && discoveries.length > 0) {
    children.push(
      new Paragraph({
        text: "3. Empirical Discoveries & Evidence Summary",
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 120 },
      }),
      makeDocxTable(
        ["Category", "Finding", "Statistical Evidence"],
        discoveries.slice(0, 6).map((d) => [
          d.category.toUpperCase(),
          d.title,
          `${d.evidence.method}: ${d.evidence.calculated_value} (${formatPVal(d.evidence.p_value)})`,
        ])
      )
    );
  }

  const doc = new Document({
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  const suffix =
    scope === "scenario"
      ? `forecast_${scenario?.time_horizon || "projection"}`
      : scope === "model"
      ? `${modelType}_model`
      : "research_dossier";
  triggerBlobDownload(blob, `DELTASCOPE_${suffix}_${datasetId}.docx`);
}
