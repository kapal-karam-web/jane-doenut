import {
  Document,
  PageOrientation,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import apiClient from "../services/apiClient";
import {
  labelOrderStatus,
  labelPaymentStatus,
  labelShippingStatus,
} from "./orderStatusLabels";

function safeText(value) {
  return String(value ?? "").replace(/^[=+\-@]/, "'$&").replace(/[\r\n]+/g, " ").trim();
}

function formatDate(value) {
  if (!value) return "Belum tersedia";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Belum tersedia"
    : new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

function formatAmount(value) {
  return Number(value || 0);
}

function getExportRows(orders) {
  return orders.map((order) => ({
    "Nomor pesanan": safeText(order.orderNumber),
    "Nama pelanggan": safeText(order.customerName),
    Tanggal: formatDate(order.createdAt),
    "Produk/ringkasan item": safeText(
      order.items?.length
        ? order.items.map((item) => `${item.productName} x${item.quantity}`).join("; ")
        : `${order.itemCount || 0} item`,
    ),
    Total: formatAmount(order.total),
    "Metode pembayaran": safeText(order.payment?.method),
    "Status pembayaran": labelPaymentStatus(order.payment?.status),
    "Status pesanan": labelOrderStatus(order.status),
    "Status pengiriman": labelShippingStatus(order.shippingStatus),
  }));
}

export async function loadOrdersForExport({ status, shippingStatus, search }) {
  const rows = [];
  const params = new URLSearchParams({ page: "1", pageSize: "100" });
  if (status) params.set("status", status);
  if (shippingStatus) params.set("shippingStatus", shippingStatus);
  if (search.trim()) params.set("q", search.trim());

  let page = 1;
  let total = 0;
  do {
    params.set("page", String(page));
    const response = await apiClient(`orders?${params}`);
    total = response.total;
    rows.push(...response.data);
    page += 1;
  } while (rows.length < total && page <= 10);

  return Promise.all(rows.map(async (order) => {
    try {
      return await apiClient(`orders/${encodeURIComponent(order.id)}`);
    } catch {
      return order;
    }
  }));
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function filename(extension) {
  const date = new Date().toISOString().slice(0, 10);
  return `jane-doenut-orders-${date}.${extension}`;
}

export function exportOrdersPdf(orders) {
  const rows = getExportRows(orders);
  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  doc.setFontSize(16);
  doc.text("Jane Doenut - Data Pesanan", 40, 40);
  doc.setFontSize(9);
  doc.text(`Tanggal export: ${formatDate(new Date())}`, 40, 58);
  autoTable(doc, {
    startY: 72,
    head: [Object.keys(rows[0] || {
      "Nomor pesanan": "", "Nama pelanggan": "", Tanggal: "", "Produk/ringkasan item": "",
      Total: "", "Metode pembayaran": "", "Status pembayaran": "", "Status pesanan": "",
      "Status pengiriman": "",
    })],
    body: rows.map((row) => Object.values(row)),
    styles: { fontSize: 7, cellPadding: 4, overflow: "linebreak" },
    headStyles: { fillColor: [169, 67, 39] },
  });
  downloadBlob(doc.output("blob"), filename("pdf"));
}

export async function exportOrdersDocx(orders) {
  const columnWidths = [1900, 1500, 1400, 2850, 900, 1900, 1750, 1700, 2038];
  const tableWidth = columnWidths.reduce((total, width) => total + width, 0);
  const rows = getExportRows(orders);
  const headers = Object.keys(rows[0] || {
    "Nomor pesanan": "", "Nama pelanggan": "", Tanggal: "", "Produk/ringkasan item": "",
    Total: "", "Metode pembayaran": "", "Status pembayaran": "", "Status pesanan": "",
    "Status pengiriman": "",
  });
  const tableRows = [
    new TableRow({
      tableHeader: true,
      children: headers.map((header) => new TableCell({
        width: { size: columnWidths[headers.indexOf(header)], type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 80, right: 80 },
        shading: { fill: "F8DBCD" },
        children: [new Paragraph({
          spacing: { after: 0 },
          children: [new TextRun({ text: header, bold: true, size: 16 })],
        })],
      })),
    }),
    ...rows.map((row) => new TableRow({
      cantSplit: true,
      children: headers.map((header) => new TableCell({
        width: { size: columnWidths[headers.indexOf(header)], type: WidthType.DXA },
        margins: { top: 80, bottom: 80, left: 80, right: 80 },
        children: [new Paragraph({
          spacing: { after: 0 },
          children: [new TextRun({ text: String(row[header] ?? ""), size: 16 })],
        })],
      })),
    })),
  ];
  const doc = new Document({
    sections: [{
      properties: {
        page: {
          size: {
            width: 16838,
            height: 11906,
            orientation: PageOrientation.LANDSCAPE,
          },
          margin: { top: 720, bottom: 720, left: 450, right: 450 },
        },
      },
      children: [
        new Paragraph({ children: [new TextRun({ text: "Jane Doenut - Data Pesanan", bold: true, size: 32 })] }),
        new Paragraph(`Tanggal export: ${formatDate(new Date())}`),
        new Table({
          width: { size: tableWidth, type: WidthType.DXA },
          columnWidths,
          layout: TableLayoutType.FIXED,
          rows: tableRows,
        }),
      ],
    }],
  });
  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, filename("docx"));
}

export function exportOrdersExcel(orders) {
  const rows = getExportRows(orders);
  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet["!cols"] = Object.keys(rows[0] || {}).map(() => ({ wch: 22 }));
  worksheet["!autofilter"] = { ref: worksheet["!ref"] || "A1:A1" };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Pesanan");
  const bytes = XLSX.write(workbook, {
    bookType: "xlsx",
    type: "array",
    cellDates: true,
  });
  downloadBlob(
    new Blob([bytes], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    filename("xlsx"),
  );
}
