/** Turn the on-screen bill sheet into a PDF (A4 or A5). Tamil text is rasterised, so it always renders correctly. */
export async function downloadSheetPdf(el: HTMLElement, filename: string, size: 'A4' | 'A5') {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(el, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false });
  const pdf = new jsPDF({ unit: 'mm', format: size.toLowerCase(), orientation: 'portrait' });
  const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
  const pxPerPage = Math.floor((canvas.width * ph) / pw);
  let y = 0, page = 0;
  while (y < canvas.height - 2) {
    const slice = document.createElement('canvas');
    slice.width = canvas.width; slice.height = Math.min(pxPerPage, canvas.height - y);
    slice.getContext('2d')!.drawImage(canvas, 0, y, canvas.width, slice.height, 0, 0, canvas.width, slice.height);
    if (page > 0) pdf.addPage();
    pdf.addImage(slice.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pw, (slice.height * pw) / canvas.width);
    y += pxPerPage; page++;
  }
  pdf.save(filename);
}
