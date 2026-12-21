import type { Chart } from './report-model';

// Exported charts are always drawn on white, so this palette is mode-independent.
// Brand blue + yellow lead; the rest are distinct, print-safe supporting hues.
const COLORS = [
  '#073066', // brand blue
  '#f6c500', // brand yellow
  '#4f8fd6',
  '#b45309',
  '#be123c',
  '#475569',
];

export function drawChart(chart: Chart) {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height =
    chart.kind === 'pie' ? 310 : Math.max(170, 115 + 30 * chart.rows.length);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Charts are unavailable.');
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = 'bold 25px system-ui';
  ctx.fillStyle = '#0b1f40';
  ctx.fillText(chart.title, 26, 39);
  ctx.font = '17px system-ui';
  function legend(label: string, index: number, x: number, y: number) {
    if (!ctx) return;
    ctx.fillStyle = COLORS[index % COLORS.length];
    ctx.fillRect(x, y - 13, 15, 15);
    ctx.fillStyle = '#0b1f40';
    ctx.fillText(label, x + 24, y);
  }
  if (chart.kind === 'pie') {
    const total = chart.rows.reduce((sum, row) => sum + row.counts[0], 0);
    let angle = -Math.PI / 2;
    chart.rows.forEach(({ label, counts }, index) => {
      const end = angle + (counts[0] / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(210, 173);
      ctx.arc(210, 173, 103, angle, end);
      ctx.closePath();
      ctx.fillStyle = COLORS[index % COLORS.length];
      ctx.fill();
      legend(`${label} · ${counts[0]}`, index, 390, 95 + 29 * index);
      angle = end;
    });
  } else {
    const max = Math.max(
      1,
      ...chart.rows.map(({ counts }) =>
        counts.reduce((sum, count) => sum + count, 0),
      ),
    );
    chart.rows.forEach(({ label, counts }, index) => {
      const y = 78 + 30 * index;
      let x = 195;
      ctx.fillStyle = '#0b1f40';
      ctx.fillText(label, 26, y + 15, 160);
      counts.forEach((count, n) => {
        const width = (620 * count) / max;
        ctx.fillStyle = COLORS[n % COLORS.length];
        ctx.fillRect(x, y, width, 19);
        x += width;
      });
      ctx.fillStyle = '#0b1f40';
      ctx.fillText(
        String(counts.reduce((sum, count) => sum + count, 0)),
        x + 9,
        y + 15,
      );
    });
    chart.series.forEach((name, index) =>
      legend(name, index, 26 + index * 143, canvas.height - 12),
    );
  }
  return canvas;
}

export function exportCanvas(charts: Chart[]) {
  const images = charts.map(drawChart);
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = images.reduce(
    (height, image) => height + image.height + 12,
    0,
  );
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Chart export unavailable.');
  ctx.fillStyle = '#edf2f7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let y = 0;
  for (const image of images) {
    ctx.drawImage(image, 0, y);
    y += image.height + 12;
  }
  return canvas;
}

export function download(blob: Blob, file: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function chartPdf(charts: Chart[]) {
  const encoder = new TextEncoder();
  const sections: BlobPart[] = [];
  const offsets = [0];
  let length = 0;
  function write(content: string | ArrayBuffer) {
    const data =
      typeof content === 'string' ? encoder.encode(content) : content;
    length += data.byteLength;
    sections.push(data);
  }
  function object(id: number, content: string, bytes?: ArrayBuffer) {
    offsets[id] = length;
    write(`${id} 0 obj\n${content}`);
    if (bytes) {
      write('\nstream\n');
      write(bytes);
      write('\nendstream');
    }
    write('\nendobj\n');
  }
  write('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(
    2,
    `<< /Type /Pages /Count ${charts.length} /Kids [${charts.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`,
  );
  for (const [index, chart] of charts.entries()) {
    const canvas = drawChart(chart);
    const jpeg = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('Export failed.'))),
        'image/jpeg',
        0.92,
      ),
    );
    const id = 3 + index * 3;
    const scale = Math.min(540 / canvas.width, 740 / canvas.height);
    const width = (canvas.width * scale).toFixed(2);
    const height = (canvas.height * scale).toFixed(2);
    const commands = encoder.encode(
      `q\n${width} 0 0 ${height} 36 ${(756 - Number(height)).toFixed(2)} cm\n/Chart Do\nQ`,
    );
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Chart ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`,
    );
    object(id + 1, `<< /Length ${commands.byteLength} >>`, commands.buffer);
    object(
      id + 2,
      `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>`,
      await jpeg.arrayBuffer(),
    );
  }
  const xref = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1))
    write(`${String(offset).padStart(10, '0')} 00000 n \n`);
  write(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`,
  );
  return new Blob(sections, { type: 'application/pdf' });
}
