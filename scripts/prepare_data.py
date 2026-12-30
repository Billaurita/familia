"""Bersihkan dataset SIMULASI Familia dan hasilkan data/seed.json untuk Firestore.

Pakai:  python scripts/prepare_data.py "<path ke file .xlsx>"
Isi keluaran:
  - demo: baris Arsip/Pengajuan/Pemeriksaan milik R-DEMO dari dataset simulasi (metadata saja; ditulis seed.mjs ke bi_*)
  - system: agregat anonim semua ruang (Ringkasan Sistem, kualitas data, durasi & antrean per kelompok,
    sebaran kelengkapan antarruang per periode x kelompok x kategori, anomali waktu per bulan per kelompok x kategori)
  - waktu: pengajuan & keputusan per tanggal WIB, per kelompok cluster x kategori (drill tahun -> tanggal);
    bila > 900 KB dipecah: waktu ("Semua" saja, + daftar "pecah") dan waktu_<Kategori>
  - slot: status & median usia per slot dan per kategori, semua ruang dan per kelompok cluster
  - model: XGBoost vs median latih (MAE, RMSE, MAPE, R2, scatter); model.evaluasi = metrik kedua model pada data uji
    yang sama + jumlah dan rentang tanggal data uji
  - cluster: Ward pada profil ruang (dendrogram + ringkasan kelompok)
  - nlp: Bag of Words vs TF-IDF pada catatan proses (termasuk frasa bernegasi)
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.cluster.hierarchy import dendrogram, fcluster, linkage
from sklearn.feature_extraction.text import CountVectorizer, TfidfVectorizer
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.metrics.pairwise import cosine_similarity
from xgboost import XGBRegressor

REF = pd.Timestamp("2026-12-15 23:59")  # posisi acuan dari sheet "Mulai"
DEMO = "R-DEMO"
SLOTS = ["S01", "S02", "S03", "S04", "D01", "D02", "D03", "D04", "D05", "A01", "A02", "K01", "K02", "K03"]
KAT = {"S": "Silsilah", "D": "Dokumen", "A": "Aset", "K": "Kenangan"}
# Sebaran kelengkapan antarruang: persen slot terisi per ruang, batas kanan inklusif (25% masuk "0-25", 25,1% masuk "26-50")
SEBARAN_BIN, SEBARAN_LBL = [0, 25, 50, 75, 100], ["0-25", "26-50", "51-75", "76-100"]


def parse_time(s):
    s = str(s).strip()
    for fmt in ("%Y-%m-%d %H:%M", "%d/%m/%Y %H:%M"):
        try:
            return pd.to_datetime(s, format=fmt)
        except ValueError:
            pass
    return pd.NaT


def num(s):
    """Ambil bilangan dari teks bersatuan: 'v2' -> 2, '7 elemen' -> 7, '3 orang' -> 3; kosong -> NaN."""
    return pd.to_numeric(s.astype(str).str.extract(r"(\d+)")[0], errors="coerce")


def clean(x):
    q = {}
    ruang, arsip, ver, cek = (x[k].copy() for k in ("Ruang", "Arsip", "Pengajuan", "Pemeriksaan"))
    q["awal"] = {"ruang": len(ruang), "arsip": len(arsip), "pengajuan": len(ver), "pemeriksaan": len(cek)}

    # kunci: buang spasi, huruf besar
    ruang["id_ruang"] = ruang.id_ruang.astype(str).str.strip().str.upper()
    for c in ("id_arsip", "id_ruang", "id_slot"):
        arsip[c] = arsip[c].astype(str).str.strip().str.upper()
    for c in ("id_versi", "id_arsip"):
        ver[c] = ver[c].astype(str).str.strip().str.upper()
    for c in ("id_cek", "id_versi"):
        cek[c] = cek[c].astype(str).str.strip().str.upper()
    ruang["jumlah_pengelola"] = num(ruang.jumlah_pengelola).astype(int)

    # salinan identik
    q["duplikat_identik"] = {
        "arsip": int(arsip.duplicated().sum()),
        "pengajuan": int(ver.duplicated().sum()),
        "pemeriksaan": int(cek.duplicated().sum()),
    }
    ruang, arsip, ver, cek = (d.drop_duplicates() for d in (ruang, arsip, ver, cek))
    for d, k in ((arsip, "id_arsip"), (ver, "id_versi"), (cek, "id_cek")):
        assert not d[k].duplicated().any(), f"kunci {k} tidak unik setelah hapus duplikat"

    # tipe & satuan
    ver["versi_ke"] = num(ver.versi_ke).astype(int)
    ver["jumlah_elemen"] = num(ver.jumlah_elemen)  # kosong = tidak tercatat, bukan 0
    ver["waktu_ubah"] = ver.waktu_ubah.map(parse_time)
    cek["waktu_putus"] = cek.waktu_putus.map(parse_time)
    norm = {"disetujui": "Disetujui", "ok": "Disetujui", "revisi": "Revisi", "perbaiki": "Revisi"}
    cek["keputusan"] = cek.keputusan.astype(str).str.strip().str.lower().map(norm)
    cek["catatan_proses"] = cek.catatan_proses.map(lambda s: None if pd.isna(s) or not str(s).strip() else str(s).strip().capitalize())
    q["jumlah_elemen_kosong"] = int(ver.jumlah_elemen.isna().sum())
    q["catatan_kosong"] = int(cek.catatan_proses.isna().sum())
    q["tanggal_tidak_valid"] = int(ver.waktu_ubah.isna().sum() + cek.waktu_putus.isna().sum())

    # kunci yatim
    o1 = ~arsip.id_ruang.isin(ruang.id_ruang) | ~arsip.id_slot.isin(SLOTS)
    arsip = arsip[~o1]
    o2 = ~ver.id_arsip.isin(arsip.id_arsip)
    ver = ver[~o2]
    o3 = ~cek.id_versi.isin(ver.id_versi)
    cek = cek[~o3]
    q["kunci_yatim"] = int(o1.sum() + o2.sum() + o3.sum())

    # keunikan pasangan ruang-slot
    q["pasangan_ganda"] = int(arsip.duplicated(["id_ruang", "id_slot"]).sum())
    # satu keputusan per versi: ambil keputusan paling awal
    cek = cek.sort_values("waktu_putus").drop_duplicates("id_versi")

    # validitas waktu: keputusan sebelum pengajuan dikarantina (tidak dipakai untuk durasi)
    m = cek.merge(ver[["id_versi", "waktu_ubah"]], on="id_versi")
    bad = m[m.waktu_putus < m.waktu_ubah].id_versi
    q["anomali_waktu"] = int(len(bad))
    cek["karantina"] = cek.id_versi.isin(bad)

    q["akhir"] = {"ruang": len(ruang), "arsip": len(arsip), "pengajuan": len(ver), "pemeriksaan": len(cek)}
    arsip["kategori"] = arsip.id_slot.str[0].map(KAT)
    return ruang, arsip, ver, cek, q


def posisi_terkini(arsip, ver, cek, ref=REF):
    """Satu baris per arsip per posisi `ref`: versi terbaru (waktu_ubah, lalu versi_ke terbesar) + keputusannya."""
    v = ver[ver.waktu_ubah <= ref].sort_values(["waktu_ubah", "versi_ke"]).drop_duplicates("id_arsip", keep="last")
    v = v.merge(cek[["id_versi", "keputusan", "waktu_putus"]], on="id_versi", how="left")
    v.loc[v.waktu_putus > ref, "keputusan"] = np.nan
    v["status"] = v.keputusan.fillna("Menunggu")
    v["usia_hari"] = (ref - v.waktu_ubah).dt.days
    return arsip.merge(v, on="id_arsip")


def iso(t):
    return None if pd.isna(t) else t.strftime("%Y-%m-%dT%H:%M:00+07:00")


def bucket(d):
    return "0-30" if d <= 30 else ("31-90" if d <= 90 else ">90")


def main(path):
    x = pd.read_excel(path, sheet_name=None)
    ruang, arsip, ver, cek, quality = clean(x)
    pos = posisi_terkini(arsip, ver, cek)

    # ---------- R-DEMO (ruang contoh dataset simulasi) ----------
    da = arsip[arsip.id_ruang == DEMO]
    dv = ver[ver.id_arsip.isin(da.id_arsip)]
    dc = cek[cek.id_versi.isin(dv.id_versi)]
    demo = {
        "ruang": {"id_ruang": DEMO, "jumlah_pengelola": int(ruang.set_index("id_ruang").jumlah_pengelola[DEMO])},
        "arsip": [{"id_arsip": r.id_arsip, "id_ruang": r.id_ruang, "id_slot": r.id_slot} for r in da.itertuples()],
        "pengajuan": [
            {"id_versi": r.id_versi, "id_arsip": r.id_arsip, "id_ruang": DEMO, "versi_ke": int(r.versi_ke),
             "waktu_ubah": iso(r.waktu_ubah), "jumlah_elemen": None if pd.isna(r.jumlah_elemen) else int(r.jumlah_elemen)}
            for r in dv.itertuples()
        ],
        "pemeriksaan": [
            {"id_cek": r.id_cek, "id_versi": r.id_versi, "id_ruang": DEMO, "waktu_putus": iso(r.waktu_putus),
             "keputusan": r.keputusan, "catatan_proses": r.catatan_proses}
            for r in dc.itertuples()
        ],
    }

    # ---------- Agregat anonim semua ruang ----------
    n_ruang = len(ruang)
    per_kat = {k: round(100 * len(pos[pos.kategori == k]) / (n_ruang * sum(s[0] == k[0] for s in SLOTS)), 1) for k in KAT.values()}
    pos["kelompok"] = pos.usia_hari.map(bucket)
    usia = (pos.kelompok.value_counts(normalize=True) * 100).round(1).reindex(["0-30", "31-90", ">90"], fill_value=0).to_dict()
    dur = cek[~cek.karantina].merge(ver[["id_versi", "waktu_ubah"]], on="id_versi")
    dur["jam"] = (dur.waktu_putus - dur.waktu_ubah).dt.total_seconds() / 3600
    bulan = pd.period_range(REF - pd.DateOffset(months=5), REF, freq="M")
    tren = [
        {"bulan": str(b), "pengajuan": int((ver.waktu_ubah.dt.to_period("M") == b).sum()),
         "keputusan": int((cek.waktu_putus.dt.to_period("M") == b).sum())}
        for b in bulan
    ]
    jumlah_arsip = pos.groupby("id_ruang").size()
    system = {
        "ref": iso(REF),
        "ruang_aktif": int(n_ruang),
        "rata_kelengkapan": round(100 * len(pos) / (n_ruang * len(SLOTS)), 1),
        "pengajuan_menunggu": int((pos.status == "Menunggu").sum()),
        "median_durasi_jam": round(float(dur.jam.median()), 1),
        "kelengkapan_kategori": per_kat,
        "usia_persen": usia,
        "tren_bulanan": tren,
        "sampel_ruang": [
            {"id_ruang": r.id_ruang, "jumlah_pengelola": int(r.jumlah_pengelola), "jumlah_arsip": int(jumlah_arsip.get(r.id_ruang, 0))}
            for r in ruang.head(12).itertuples()
        ],
        "kualitas": quality,
        # mode sumber data untuk penanda di Ringkasan Sistem; seed.mjs menambah "diperbarui" (waktu seed)
        "meta": {"sumber": "demo", "dibangun": pd.Timestamp.now(tz="Asia/Jakarta").isoformat(timespec="minutes"),
                 "dataset": Path(path).name},
    }

    # ---------- XGBoost: jam menuju keputusan pertama ----------
    vv = ver.merge(arsip[["id_arsip", "id_ruang", "id_slot", "kategori"]], on="id_arsip")
    vv = vv.merge(ruang, on="id_ruang").merge(dur[["id_versi", "jam", "waktu_putus"]], on="id_versi", how="left")
    vv = vv.sort_values(["id_arsip", "waktu_ubah", "versi_ke"])
    # hanya informasi yang diketahui saat diajukan
    vv["jam_ke"] = vv.waktu_ubah.dt.hour
    vv["hari_ke"] = vv.waktu_ubah.dt.dayofweek
    vv["revisi_sebelumnya"] = vv.versi_ke.gt(1).astype(int)
    feats = ["versi_ke", "jumlah_elemen", "jam_ke", "hari_ke", "jumlah_pengelola", "revisi_sebelumnya"]
    X = pd.get_dummies(vv[feats + ["kategori"]], columns=["kategori"], dtype=float)
    X["jumlah_pengelola"] = X.jumlah_pengelola.astype(float)
    sep, des = pd.Timestamp("2026-09-01"), pd.Timestamp("2026-12-01")
    tr = vv.jam.notna() & (vv.waktu_putus < sep)
    te = vv.jam.notna() & vv.waktu_ubah.between(sep, des - pd.Timedelta(minutes=1)) & (vv.waktu_putus < des)
    model = XGBRegressor(n_estimators=300, max_depth=4, learning_rate=0.05, subsample=0.9, random_state=42)
    model.fit(X[tr], vv.jam[tr])
    y, p = vv.jam[te].to_numpy(), model.predict(X[te])
    base = np.full_like(y, vv.jam[tr].median())

    def metrics(pred):
        nz = y > 0
        return {"mae": round(float(mean_absolute_error(y, pred)), 2),
                "rmse": round(float(np.sqrt(mean_squared_error(y, pred))), 2),
                "mape": round(float(np.mean(np.abs((y[nz] - pred[nz]) / y[nz])) * 100), 1),
                "r2": round(float(r2_score(y, pred)), 3)}

    mx, mb = metrics(p), metrics(base)
    uji = vv[te]
    evaluasi = {
        "xgboost": mx, "median": mb, "n_uji": len(y), "n_mape": int((y > 0).sum()),
        "tanggal_awal": iso(uji.waktu_ubah.min()), "tanggal_akhir": iso(uji.waktu_ubah.max()),  # waktu pengajuan
        "putus_akhir": iso(uji.waktu_putus.max()),
    }
    # self-check: kedua model dinilai pada baris uji yang sama, tidak bocor ke data latih, dan metrik sesuai definisinya
    assert not (tr & te).any() and len(y) == len(p) == len(base) == int(te.sum()) > 0
    assert sep <= uji.waktu_ubah.min() <= uji.waktu_ubah.max() < des and uji.waktu_putus.max() < des
    assert vv.waktu_putus[tr].max() < sep
    for nama, m, pred in (("xgboost", mx, p), ("median", mb, base)):
        e = y - pred
        assert set(m) == {"r2", "mae", "rmse", "mape"} and all(np.isfinite(v) for v in m.values()), nama
        assert abs(m["r2"] - (1 - (e ** 2).sum() / ((y - y.mean()) ** 2).sum())) < 1e-3, nama
        assert abs(m["mae"] - np.abs(e).mean()) < 1e-2 and abs(m["rmse"] - np.sqrt((e ** 2).mean())) < 1e-2, nama
        assert m["mae"] <= m["rmse"] and m["r2"] <= 1, nama
    err = np.abs(y - p)
    big = int(err.argmax())
    rng = np.random.default_rng(0)
    pick = rng.choice(len(y), size=min(150, len(y)), replace=False)
    model_out = {
        "xgboost": mx, "median": mb, "evaluasi": evaluasi, "median_latih": round(float(vv.jam[tr].median()), 1),
        "n_latih": int(tr.sum()), "n_uji": int(te.sum()),
        "n_demo_desember": int((vv.waktu_ubah >= des).sum()),
        "scatter": [[round(float(y[i]), 1), round(float(p[i]), 1)] for i in pick],
        "galat_terbesar": {"id_versi": vv[te].iloc[big].id_versi, "aktual": round(float(y[big]), 1), "prediksi": round(float(p[big]), 1)},
        "fitur": list(X.columns),
    }
    # Prediksi pengajuan Desember (dipisahkan dari latih/uji). Per versi hanya id_versi, prediksi, status per REF, dan aktual
    # (jam ke keputusan; None bila menunggu atau keputusannya anomali/dikarantina). Tanpa id_ruang, slot, atau isi.
    dm = (vv.waktu_ubah >= des).to_numpy()
    putus = set(cek[cek.waktu_putus <= REF].id_versi)
    pred_des = model.predict(X[dm])
    model_out["prediksi_desember"] = [
        {"id_versi": r.id_versi, "prediksi_jam": round(float(yh), 1),
         "status": "Diputuskan" if r.id_versi in putus else "Menunggu",
         "aktual_jam": None if pd.isna(r.jam) or r.id_versi not in putus else round(float(r.jam), 1)}
        for r, yh in zip(vv[dm].itertuples(), pred_des)
    ]
    assert len(model_out["prediksi_desember"]) == model_out["n_demo_desember"]
    assert all(x["aktual_jam"] is None for x in model_out["prediksi_desember"] if x["status"] == "Menunggu")

    # ---------- Ward clustering profil ruang ----------
    prof = pos.groupby("id_ruang").agg(
        terisi=("id_arsip", lambda s: len(s) / len(SLOTS)),
        menunggu=("status", lambda s: (s == "Menunggu").mean()),
        median_usia=("usia_hari", "median"),
    ).reindex(ruang.id_ruang).fillna({"terisi": 0, "menunggu": 0, "median_usia": 0})
    Z = (prof - prof.mean()) / prof.std(ddof=0)
    L = linkage(Z.to_numpy(), method="ward")
    h = L[:, 2]
    # k kelompok = potong di antara h[-k] dan h[-(k-1)]; pilih k (2..6) dengan celah terbesar
    k = max(range(2, 7), key=lambda k: h[-(k - 1)] - h[-k])
    cut = float((h[-k] + h[-(k - 1)]) / 2)
    lab = fcluster(L, k, criterion="maxclust")
    dend = dendrogram(L, truncate_mode="lastp", p=12, no_plot=True)
    prof["kelompok"] = lab
    cluster_out = {
        "k": k, "tinggi_potong": round(cut, 2),
        "alasan": f"Lompatan jarak penggabungan terbesar di antara {k} kelompok terakhir (Ward, data distandardisasi).",
        "dendrogram": {"icoord": dend["icoord"], "dcoord": [[round(v, 3) for v in d] for d in dend["dcoord"]]},
        "kelompok": [
            {"kelompok": int(g), "n_ruang": int(len(d)), "terisi_persen": round(100 * d.terisi.mean(), 1),
             "menunggu_persen": round(100 * d.menunggu.mean(), 1), "median_usia_hari": round(float(d.median_usia.median()), 1)}
            for g, d in prof.groupby("kelompok")
        ],
        "kelompok_demo": int(prof.loc[DEMO, "kelompok"]),
    }

    # ---------- Agregat anonim untuk slicer/drill: semua ruang + per kelompok cluster ----------
    # id_ruang hanya dipakai untuk mengelompokkan; yang dikirim cuma hitungan per kelompok.
    kel = {"Semua": list(ruang.id_ruang), **{f"K{g}": list(d.index) for g, d in prof.groupby("kelompok")}}
    va = ver.merge(arsip[["id_arsip", "id_ruang", "kategori"]], on="id_arsip")
    ca = cek.merge(va[["id_versi", "id_ruang", "kategori", "waktu_ubah"]], on="id_versi")
    ca["jam"] = (ca.waktu_putus - ca.waktu_ubah).dt.total_seconds() / 3600
    hari = lambda s: s.dt.strftime("%Y-%m-%d").value_counts()  # waktu dataset sudah WIB
    BIN, LBL, USIA = [0, 12, 24, 36, 48, np.inf], ["0-12", "12-24", "24-36", "36-48", ">48"], ["0-30", "31-90", ">90"]
    KATS = list(KAT.values())

    def harian(v, c):
        t = pd.concat([hari(v.waktu_ubah).rename("p"), hari(c.waktu_putus).rename("k")], axis=1).fillna(0).astype(int).sort_index()
        return [[d, int(r.p), int(r.k)] for d, r in t.iterrows()]

    def harian_kat(ids):
        v, c = va[va.id_ruang.isin(ids)], ca[ca.id_ruang.isin(ids)]
        return {"Semua": harian(v, c), **{k: harian(v[v.kategori == k], c[c.kategori == k]) for k in KATS}}

    def pecah_waktu(w):
        """stats/waktu hanya "Semua" + stats/waktu_<Kategori> per kategori (dipakai bila > batas ukuran)."""
        return {"waktu": {"ref": w["ref"], "pecah": KATS, "kelompok": {g: {"Semua": d["Semua"]} for g, d in w["kelompok"].items()}},
                **{f"waktu_{k}": {"ref": w["ref"], "kelompok": {g: {k: d[k]} for g, d in w["kelompok"].items()}} for k in KATS}}

    def status_agg(df, n_ruang, n_slot):
        s, u = df.status, df.usia_hari.map(bucket)
        return {"kapasitas": n_ruang * n_slot, "ruang_terisi": int(df.id_ruang.nunique()), "terisi": int(len(df)),
                "kosong": int(n_ruang * n_slot - len(df)), "disetujui": int((s == "Disetujui").sum()),
                "menunggu": int((s == "Menunggu").sum()), "revisi": int((s == "Revisi").sum()),
                "median_usia_hari": None if df.empty else round(float(df.usia_hari.median()), 1),
                "usia": {k: int((u == k).sum()) for k in USIA}}

    def durasi_agg(df):
        ok = df[~df.karantina]
        h = pd.cut(ok.jam, BIN, right=False, labels=LBL).value_counts().reindex(LBL, fill_value=0)
        return {"n": int(len(ok)), "karantina": int(df.karantina.sum()), "histogram": {k: int(v) for k, v in h.items()},
                "median_jam": None if ok.empty else round(float(ok.jam.median()), 1),
                "p90_jam": None if ok.empty else round(float(ok.jam.quantile(0.9)), 1)}

    def antrean_pada(ref):
        """Setiap versi yang sudah diajukan dan belum diputus per `ref` (sama dengan hitungRuang), + usia tunggu."""
        t = va[va.waktu_ubah <= ref].merge(ca[["id_versi", "waktu_putus"]], on="id_versi", how="left")
        t = t[t.waktu_putus.isna() | (t.waktu_putus > ref)].copy()
        t["usia"] = (ref - t.waktu_ubah).dt.days.map(bucket)
        return t

    def antrean_agg(df):
        x = pd.crosstab(df.kategori, df.usia).reindex(index=KATS, columns=USIA, fill_value=0)
        return {"Semua": {u: int(x[u].sum()) for u in USIA}, **{k: {u: int(x.at[k, u]) for u in USIA} for k in KATS}}

    def sebaran_agg(df, ids, slots):
        """Jumlah ruang per rentang persen slot terisi + ruang yang semua slotnya terisi (apa pun hasil pemeriksaannya).
        Ruang tanpa arsip ikut dihitung (0%). Hanya hitungan, tanpa id ruang."""
        n = df[df.id_slot.isin(slots)].groupby("id_ruang").id_slot.nunique().reindex(ids, fill_value=0)
        b = pd.cut(100 * n / len(slots), SEBARAN_BIN, labels=SEBARAN_LBL, include_lowest=True).value_counts().reindex(SEBARAN_LBL, fill_value=0)
        return {**{k: int(v) for k, v in b.items()}, "lengkap": int((n == len(slots)).sum())}

    def anomali_bulan(c):
        """Keputusan yang lebih awal dari pengajuannya (dikarantina), per bulan keputusan "YYYY-MM"."""
        x = c[c.karantina].waktu_putus.dt.strftime("%Y-%m").value_counts().sort_index()
        return [[m, int(n)] for m, n in x.items()]

    slot_kat = {k: [s for s in SLOTS if KAT[s[0]] == k] for k in KATS}

    # Periode slicer: "Semua" (posisi REF), tiap tahun, tiap kuartal. Ukuran posisi (kelengkapan, status, usia, antrean)
    # dihitung per akhir periode (as-of, maks. REF); durasi memakai keputusan yang diputus di dalam periode.
    awal = min(ver.waktu_ubah.min(), cek.waktu_putus.min())
    periode = {"Semua": (pd.Timestamp.min, REF)}
    for y in range(awal.year, REF.year + 1):
        periode[str(y)] = (pd.Timestamp(f"{y}-01-01"), min(pd.Timestamp(f"{y}-12-31 23:59"), REF))
        for q in range(1, 5):
            a0 = pd.Timestamp(f"{y}-{3 * q - 2:02d}-01")
            if a0 > REF:
                break
            periode[f"{y}-Q{q}"] = (a0, min(a0 + pd.DateOffset(months=3) - pd.Timedelta(minutes=1), REF))

    waktu_out = {"ref": iso(REF), "kelompok": {g: harian_kat(ids) for g, ids in kel.items()}}
    slot_out, durasi_out, antrean_out, sebaran_out = {"ref": iso(REF), "periode": {}}, {}, {}, {}
    for p, (a0, a1) in periode.items():
        pos_p, tg_p = posisi_terkini(arsip, ver, cek, a1), antrean_pada(a1)
        c_p = ca[(ca.waktu_putus >= a0) & (ca.waktu_putus <= a1)]
        slot_out["periode"][p] = {"asof": iso(a1), "kelompok": {}}
        durasi_out[p], antrean_out[p], sebaran_out[p] = {}, {}, {}
        for g, ids in kel.items():
            p_, c_ = pos_p[pos_p.id_ruang.isin(ids)], c_p[c_p.id_ruang.isin(ids)]
            slot_out["periode"][p]["kelompok"][g] = {
                "n_ruang": len(ids),
                "slot": {s: status_agg(p_[p_.id_slot == s], len(ids), 1) for s in SLOTS},
                "kategori": {"Semua": status_agg(p_, len(ids), len(SLOTS)),
                             **{k: status_agg(p_[p_.kategori == k], len(ids), sum(s[0] == k[0] for s in SLOTS)) for k in KATS}},
            }
            durasi_out[p][g] = {"Semua": durasi_agg(c_), **{k: durasi_agg(c_[c_.kategori == k]) for k in KATS}}
            antrean_out[p][g] = antrean_agg(tg_p[tg_p.id_ruang.isin(ids)])
            sebaran_out[p][g] = {"Semua": sebaran_agg(p_, ids, SLOTS), **{k: sebaran_agg(p_, ids, slot_kat[k]) for k in KATS}}
    system["periode"] = [{"kode": p, "asof": iso(a1)} for p, (_, a1) in periode.items()]
    system["kelompok_ruang"] = [{"kelompok": g, "n_ruang": len(ids)} for g, ids in kel.items() if g != "Semua"]
    system["durasi"], system["antrean"], system["sebaran"] = durasi_out, antrean_out, sebaran_out
    system["anomali_bulan"] = {g: {"Semua": anomali_bulan(ca[ca.id_ruang.isin(ids)]),
                                   **{k: anomali_bulan(ca[ca.id_ruang.isin(ids) & (ca.kategori == k)]) for k in KATS}}
                               for g, ids in kel.items()}

    # self-check: agregat baru konsisten dengan angka lama
    W = waktu_out["kelompok"]
    sem = pd.DataFrame(W["Semua"]["Semua"], columns=["t", "p", "k"])
    for b in tren:
        m = sem[sem.t.str[:7] == b["bulan"]]
        assert (m.p.sum(), m.k.sum()) == (b["pengajuan"], b["keputusan"]), f"harian != tren {b}"
    assert sem.p.sum() == len(ver) and sem.k.sum() == len(cek)

    def per_tgl(*deret):  # jumlahkan beberapa deret [tanggal, p, k] per tanggal
        return pd.DataFrame([r for d in deret for r in d], columns=["t", "p", "k"]).groupby("t").sum()

    for g in kel:  # jumlah 4 kategori = "Semua", per tanggal, di tiap kelompok
        assert per_tgl(W[g]["Semua"]).equals(per_tgl(*(W[g][k] for k in KATS))), f"kategori != Semua di {g}"
    for k in ["Semua", *KATS]:  # jumlah K1..Kk = "Semua", per tanggal, di tiap kategori
        assert per_tgl(W["Semua"][k]).equals(per_tgl(*(W[g][k] for g in kel if g != "Semua"))), f"kelompok != Semua di {k}"
    pc = pecah_waktu(waktu_out)  # versi pecah harus bisa digabung kembali tanpa kehilangan data
    assert {g: {**pc["waktu"]["kelompok"][g], **{k: pc[f"waktu_{k}"]["kelompok"][g][k] for k in KATS}} for g in kel} == W
    S0 = slot_out["periode"]["Semua"]["kelompok"]
    assert durasi_out["Semua"]["Semua"]["Semua"]["median_jam"] == system["median_durasi_jam"]
    assert durasi_out["Semua"]["Semua"]["Semua"]["karantina"] == quality["anomali_waktu"]
    assert sum(S0["Semua"]["slot"][s]["terisi"] for s in SLOTS) == S0["Semua"]["kategori"]["Semua"]["terisi"] == len(pos)
    assert sum(antrean_out["Semua"]["Semua"]["Semua"].values()) == system["pengajuan_menunggu"]
    assert {u: round(100 * v / len(pos), 1) for u, v in S0["Semua"]["kategori"]["Semua"]["usia"].items()} == system["usia_persen"]
    tahun = [p for p in periode if len(p) == 4]
    assert sum(durasi_out[p]["Semua"]["Semua"]["n"] + durasi_out[p]["Semua"]["Semua"]["karantina"] for p in tahun) == len(cek)
    AB = system["anomali_bulan"]
    assert sum(n for _, n in AB["Semua"]["Semua"]) == quality["anomali_waktu"]
    for p, (a0, a1) in periode.items():
        for g in kel:
            for k in ["Semua", *KATS]:
                # anomali per bulan menjumlah ke karantina durasi pada periode yang sama (bulan = bulan keputusan)
                bln = [n for m, n in AB[g][k] if a0.strftime("%Y-%m") <= m <= a1.strftime("%Y-%m")]
                assert sum(bln) == durasi_out[p][g][k]["karantina"], (p, g, k)
                sb = sebaran_out[p][g][k]
                assert sum(sb[x] for x in SEBARAN_LBL) == len(kel[g]), (p, g, k)
                assert sb["lengkap"] <= sb["76-100"], (p, g, k)
            for k in KATS:  # ruang lengkap 14 slot pasti lengkap di setiap kategori
                assert sebaran_out[p][g]["Semua"]["lengkap"] <= sebaran_out[p][g][k]["lengkap"], (p, g, k)
        for x in ["lengkap", *SEBARAN_LBL]:  # kelompok K1..Kk menjumlah ke "Semua"
            assert sum(sebaran_out[p][g]["Semua"][x] for g in kel if g != "Semua") == sebaran_out[p]["Semua"]["Semua"][x], (p, x)
    for p in periode:
        for g in kel:  # kategori menjumlah ke "Semua" (status, usia, antrean, durasi)
            K = slot_out["periode"][p]["kelompok"][g]["kategori"]
            for key in ("terisi", "disetujui", "menunggu", "revisi", "kapasitas"):
                assert sum(K[k][key] for k in KATS) == K["Semua"][key], (p, g, key)
            assert all(sum(K[k]["usia"][u] for k in KATS) == K["Semua"]["usia"][u] for u in USIA), (p, g)
            assert all(sum(antrean_out[p][g][k][u] for k in KATS) == antrean_out[p][g]["Semua"][u] for u in USIA), (p, g)
            assert sum(durasi_out[p][g][k]["n"] for k in KATS) == durasi_out[p][g]["Semua"]["n"], (p, g)
        for k in ["Semua", *KATS]:  # kelompok K1..Kk menjumlah ke "Semua"
            K = slot_out["periode"][p]["kelompok"]
            assert sum(K[g]["kategori"][k]["terisi"] for g in kel if g != "Semua") == K["Semua"]["kategori"][k]["terisi"], (p, k)
            assert sum(sum(antrean_out[p][g][k].values()) for g in kel if g != "Semua") == sum(antrean_out[p]["Semua"][k].values()), (p, k)

    # ---------- NLP catatan proses ----------
    notes = cek.catatan_proses.dropna().str.lower().tolist()
    bow1 = CountVectorizer(ngram_range=(1, 1)).fit(notes)
    tfidf2 = TfidfVectorizer(ngram_range=(1, 2)).fit(notes)
    pair = ["format sudah sesuai", "format belum sesuai"]
    sim_bow = float(cosine_similarity(bow1.transform(pair))[0, 1])
    sim_tfidf = float(cosine_similarity(tfidf2.transform(pair))[0, 1])
    counts = np.asarray(bow1.transform(notes).sum(axis=0)).ravel()
    top_bow = sorted(zip(bow1.get_feature_names_out(), counts.tolist()), key=lambda t: -t[1])[:10]
    idf = sorted(zip(tfidf2.get_feature_names_out(), tfidf2.idf_.tolist()), key=lambda t: -t[1])[:10]
    nlp_out = {
        "pasangan": pair,
        "kemiripan_bow_unigram": round(sim_bow, 3),
        "kemiripan_tfidf_bigram": round(sim_tfidf, 3),
        "top_bow": [[w, int(c)] for w, c in top_bow],
        "top_idf": [[w, round(v, 2)] for w, v in idf],
        "catatan": "Unigram memisahkan 'belum' dari 'sesuai' sehingga kedua frasa tampak mirip; bigram menangkap 'belum sesuai' sebagai satu fitur.",
    }
    # Untuk kalkulator kemiripan di klien: IDF seluruh kosakata TF-IDF (unigram + bigram). Kosakata BoW unigram = unigramnya.
    nlp_out["idf"] = {t: round(float(tfidf2.idf_[i]), 6) for t, i in sorted(tfidf2.vocabulary_.items())}
    assert set(bow1.vocabulary_) == {t for t in nlp_out["idf"] if " " not in t}
    cos = lambda vec, a, b: round(float(cosine_similarity(vec.transform([a, b]))[0, 1]), 3)
    contoh = [
        ("format sudah sesuai", "format belum sesuai"),
        ("metadata sudah lengkap", "metadata belum lengkap"),
        ("kategori sudah tepat", "kategori belum tepat"),
        ("penandaan sudah ada", "penandaan belum ada"),
        ("pengaturan akses sudah sesuai", "periksa kembali pengaturan akses"),
        ("tidak ada koreksi", "kategori sudah tepat"),
    ]
    nlp_out["contoh"] = [{"a": a, "b": b, "bow": cos(bow1, a, b), "tfidf": cos(tfidf2, a, b)} for a, b in contoh]
    assert nlp_out["contoh"][0]["bow"] == nlp_out["kemiripan_bow_unigram"] and nlp_out["contoh"][0]["tfidf"] == nlp_out["kemiripan_tfidf_bigram"]

    # seed.mjs menulis setiap kunci selain "demo" ke stats/<kunci> sebagai satu string JSON; batas Firestore 1 MiB per dokumen
    BATAS = 900_000
    besar = lambda d: len(json.dumps(d, ensure_ascii=False, default=str).encode("utf-8"))
    stats = {"system": system, "waktu": waktu_out, "slot": slot_out, "model": model_out, "cluster": cluster_out, "nlp": nlp_out}
    if besar(waktu_out) >= BATAS:
        print(f"stats/waktu {besar(waktu_out)} byte >= {BATAS}: dipecah ke stats/waktu_<Kategori>")
        stats.update(pc)
    for k, d in stats.items():
        n = besar(d)
        assert n < BATAS, f"stats/{k} {n} byte, terlalu dekat batas 1 MiB Firestore"
        print(f"stats/{k}: {n / 1024:.1f} KiB")
    out = {"demo": demo, **stats}
    dest = Path(__file__).resolve().parent.parent / "data" / "seed.json"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=str), encoding="utf-8")
    print("ok ->", dest)
    print(json.dumps({"kualitas": quality, "model": {k: model_out[k] for k in ("xgboost", "median", "n_latih", "n_uji")},
                      "cluster": cluster_out["kelompok"], "nlp": [sim_bow, sim_tfidf],
                      "demo_rows": [len(demo["arsip"]), len(demo["pengajuan"]), len(demo["pemeriksaan"])]}, indent=1))


if __name__ == "__main__":
    main(sys.argv[1])
