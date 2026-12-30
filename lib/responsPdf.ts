export const galat = (pesan: string, status: number) => Response.json({ pesan }, { status });

/** Dialirkan, karena Vercel membatasi respons biasa 4,5 MB. */
export const kirimPdf = (pdf: Uint8Array<ArrayBuffer>, nama: string) =>
  new Response(new Blob([pdf]).stream(), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${nama}"`,
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });
