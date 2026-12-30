/**
 * Jaga pendengar realtime tetap hidup. Firestore menghentikan pendengar setelah satu galat (mis. aturan belum terbit atau akses
 * baru dibuka), jadi dipasang ulang setiap `jeda` ms sampai berhasil. Galatnya dicatat sekali saja. Mengembalikan fungsi berhenti.
 */
export function pantau(nama: string, pasang: (gagal: (e: Error) => void) => () => void, jeda = 10_000) {
  let berhenti = () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let dicatat = false;
  const mulai = () => {
    berhenti = pasang((e) => {
      if (!dicatat) console.error(`watch ${nama}:`, e.message);
      dicatat = true;
      timer = setTimeout(mulai, jeda);
    });
  };
  mulai();
  return () => {
    clearTimeout(timer);
    berhenti();
  };
}
