"use strict";
/* Semua yang kejadian pas orang klik/ngetik: pilih tanggal, catatan baru, ikut nitip, isi nominal, lunas, hapus, tiket & copas pengingat. */

/* ---------- form "catatan baru" / "edit" (dialog sticky note) ---------- */
function setRadio(name, value) { for (const r of $$(`input[name="${name}"]`)) r.checked = r.value === value; }
function getRadio(name) { const r = $(`input[name="${name}"]:checked`); return r ? r.value : ""; }
function tambahBaris(o = {}) {
  const id = o.id || idBaru();
  const harga = "harga" in o ? o.harga : o.jumlah; // yang diketik = harga, bukan tagihan akhir
  const nom = harga == null ? "" : String(harga);
  const pv = previewNominal(nom);
  const row = h("div", { class: "row", "data-id": id, "data-lunas": ("lunasAsli" in o ? o.lunasAsli : o.lunas) ? "1" : "0", "data-bayar": o.bayar },
    h("input", { class: "r-nama", id: "r-nama-" + id, type: "text", maxlength: "30", autocomplete: "off", placeholder: "nama, misal: kelinci", "aria-label": "Nama yang nitip", value: o.nama || "" }),
    h("input", { class: "r-pesan", id: "r-pesan-" + id, type: "text", maxlength: "80", autocomplete: "off", placeholder: "nitip apa (opsional)", "aria-label": "Nitip apa", value: o.pesanan || "" }),
    h("div", { class: "r-nom-wrap" },
      h("input", { class: "r-nom", id: "r-nom-" + id, type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "nominal (nyusul)", "aria-label": "Nominal. Bisa dijumlahin, misal 10k+5k.", value: nom }),
      tombolKalku("r:" + id),
      h("span", { class: "r-preview" + (pv.err ? " err" : "") }, pv.text)),
    h("button", { type: "button", class: "r-hapus", "aria-label": "Hapus baris ini" }, "×"));
  $("#rows").append(row);
  return row;
}
/* Baris "Transfer ke mana?": nama | bank/e-wallet | nomor, semuanya isian bebas. */
function tambahRekening(r = {}) {
  const id = idBaru();
  const row = h("div", { class: "tf-row" },
    h("input", { class: "t-nama", id: "t-nama-" + id, type: "text", maxlength: "40", autocomplete: "off", placeholder: "nama (a.n.)", "aria-label": "Atas nama", value: r.nama || "" }),
    h("input", { class: "t-jenis", id: "t-jenis-" + id, type: "text", maxlength: "30", autocomplete: "off", placeholder: "bank / e-wallet", "aria-label": "Bank atau e-wallet", value: r.jenis || "" }),
    h("input", { class: "t-nomor", id: "t-nomor-" + id, type: "text", inputmode: "tel", maxlength: "40", autocomplete: "off", placeholder: "no. rek / no. HP", "aria-label": "Nomor rekening atau nomor HP", value: r.nomor || "" }),
    h("button", { type: "button", class: "r-hapus", "aria-label": "Hapus rekening ini" }, "×"));
  $("#tf-rows").append(row);
  updTf();
  return row;
}
function updTf() { $("#btn-tambah-tf").hidden = $("#tf-rows").children.length >= MAKS_REKENING; }
/* Biaya tambahan di langkah 3: tanda (+/−), nama, nominal/persen, cara bagi.
   Pajak resto/kafe (PB1) umumnya 10%, PPN barang 11%. Persen & namanya tetap bisa diganti (misal PPh lewat "Biaya lain"). */
const PRESET_BIAYA = {
  ongkir: { nama: "Ongkir", mode: "rata" },
  pajak: { nama: "Pajak", nilai: "10", mode: "persen" },
  ppn: { nama: "PPN", nilai: "11", mode: "persen" },
  diskon: { nama: "Diskon", kurang: true, mode: "harga" },
  lain: { nama: "", mode: "rata" },
};
function tambahBiaya(b = {}) {
  const row = h("div", { class: "b-row", "data-kurang": b.kurang ? "1" : "0" },
    h("button", { type: "button", class: "b-tanda", title: "Pencet buat ganti: nambah atau ngurangin" }, b.kurang ? "−" : "+"),
    h("input", { class: "b-nama", type: "text", maxlength: "40", autocomplete: "off", placeholder: b.kurang ? "misal: voucher" : "misal: biaya layanan", "aria-label": "Nama biaya", value: b.nama || "" }),
    h("div", { class: "b-nilai-wrap" },
      h("input", { class: "b-nilai", type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Nominal atau persen", value: b.nilai == null ? "" : String(b.nilai).replace(".", ",") }),
      h("span", { class: "r-preview b-preview" })),
    h("select", { class: "b-mode", "aria-label": "Cara ngitung" },
      h("option", { value: "rata" }, "Rp, bagi rata"),
      h("option", { value: "harga" }, "Rp, sesuai harga"),
      h("option", { value: "persen" }, "% dari harga")),
    h("button", { type: "button", class: "r-hapus", "aria-label": "Hapus biaya ini" }, "×"));
  $(".b-mode", row).value = ["rata", "harga", "persen"].includes(b.mode) ? b.mode : "rata";
  tandaBiaya(row);
  $("#biaya-rows").append(row);
  return row;
}
function tandaBiaya(row) {
  const kurang = row.dataset.kurang === "1", persen = $(".b-mode", row).value === "persen";
  const t = $(".b-tanda", row);
  t.textContent = kurang ? "−" : "+";
  t.setAttribute("aria-label", kurang ? "Ngurangin. Pencet buat ganti jadi nambah" : "Nambah. Pencet buat ganti jadi ngurangin");
  $(".b-nilai", row).placeholder = persen ? "misal: 10" : "misal: 10000";
}
/* "11", "2,5", "11%" -> 11 / 2.5; kosong -> null; ngaco atau di atas 100 -> NaN */
function parsePersen(raw) {
  const s = String(raw ?? "").replace(/%/g, "").trim().replace(",", ".");
  if (!s) return null;
  if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
  const p = Math.round(Number(s) * 100) / 100;
  return p > 100 ? NaN : p;
}
/* Baca baris biaya dari form. `err` = [pesan, kolom] kalau ada yang nggak kebaca (buat simpan); `list` = yang valid aja. */
function bacaBiayaForm() {
  const list = [];
  let err = null;
  for (const row of $("#biaya-rows").children) {
    const nama = rapikan($(".b-nama", row).value).slice(0, 40), iNilai = $(".b-nilai", row), teks = iNilai.value.trim();
    const mode = $(".b-mode", row).value, kurang = row.dataset.kurang === "1", persen = mode === "persen";
    if (!nama && !teks) continue;
    const nilai = persen ? parsePersen(teks) : parseNominal(teks);
    if (nilai == null) { err = err || [`Nominal ${nama || "biayanya"} diisi dulu ya.`, iNilai]; continue; }
    if (Number.isNaN(nilai)) {
      err = err || [persen ? `Persen “${teks}” gak kebaca. Tulis angka aja, misal 11.` : `Nominal “${teks}” gak kebaca. Coba tulis 10000 atau 10k.`, iNilai];
      continue;
    }
    if (nilai > 0) list.push({ nama: nama || (kurang ? "Potongan" : "Biaya lain"), nilai, persen, kurang, bagi: mode === "rata" ? "rata" : "harga" });
  }
  return { list, err };
}
/* Catatan sementara dari isi form, buat ngitung tagihan sebelum disimpan. */
function docDariForm() {
  const orang = {};
  for (const row of $("#rows").children) {
    const nama = rapikan($(".r-nama", row).value), nom = $(".r-nom", row).value;
    if (!nama && !nom.trim()) continue;
    const j = parseNominal(nom);
    orang[row.dataset.id] = { nama: nama || "?", jumlah: Number.isNaN(j) ? null : j };
  }
  const hp = parseNominal($("#f-harga-pembeli").value);
  return { pembeli: $("#f-pembeli").value, orang, biaya: bacaBiayaForm().list, hargaPembeli: Number.isNaN(hp) ? null : hp, bulat: Number($("#f-bulat").value) };
}
/* Hitung ulang tagihan di form: "= Rp22.000 → Rp21.700" di tiap orang, plus ringkasannya. */
function updTagihan() {
  const tg = hitungTagihan(docDariForm());
  for (const row of $("#rows").children) {
    const nom = $(".r-nom", row), out = $(".r-preview", row), pv = previewNominal(nom.value);
    const akhir = tg && tg.tagihan.get(row.dataset.id), harga = parseNominal(nom.value);
    out.textContent = pv.text + (akhir != null && akhir !== harga ? ` → ${rp(akhir)}` : "");
    out.classList.toggle("err", pv.err);
  }
  for (const row of $("#biaya-rows").children) {
    const teks = $(".b-nilai", row).value, persen = $(".b-mode", row).value === "persen", out = $(".b-preview", row);
    const v = persen ? parsePersen(teks) : parseNominal(teks);
    out.classList.toggle("err", Number.isNaN(v));
    out.textContent = v == null ? "" : Number.isNaN(v) ? "nggak kebaca" : persen ? `${String(v).replace(".", ",")}%` + (tg && tg.dasar ? ` = ${rp((tg.dasar * v) / 100)}` : "") : "= " + rp(v);
  }
  const ada = $("#biaya-rows").children.length > 0;
  $("#biaya-opsi").hidden = !ada;
  const hpv = previewNominal($("#f-harga-pembeli").value), hpOut = $("#harga-pembeli-pv");
  hpOut.textContent = hpv.text === "= ditraktir" ? "" : hpv.text;
  hpOut.classList.toggle("err", hpv.err);
  const ket = $("#biaya-ringkas");
  if (!ada || !tg) ket.textContent = ada ? "Isi nominal biayanya, ntar kebagi otomatis ke yang nitip." : "";
  else if (tg.tunggu) ket.textContent = "Biayanya kebagi otomatis setelah semua nominal yang nitip keisi.";
  else if (!tg.tagihan.size) ket.textContent = "Isi nominal yang nitip dulu, ntar biayanya kebagi otomatis.";
  else {
    const lebih = tg.ditagih - tg.nota;
    ket.textContent = `Harga pesanan ${rp(tg.subtotal)} → total ditagih ${rp(tg.ditagih)}` + (tg.hp > 0
      ? `, yang beli nanggung ${rp(tg.bagianPembeli)}. Total bayar ${rp(tg.nota)} (${rp(tg.ditagih)} + ${rp(tg.bagianPembeli)}).`
      : `. Total bayar ${rp(tg.nota)}` + (tg.unit > 1 && lebih > 0 ? ` (yang ditagih lebih ${rp(lebih)} karena dibulatin).` : "."));
  }
}
/* Nama yang pernah ada di catatan lain (paling sering duluan): tinggal pencet, langsung masuk daftar yang nitip.
   Yang udah ada di daftar atau lagi jadi yang beli nggak ditampilin. */
const MAKS_NAMA_CEPAT = 15;
function renderNamaCepat() {
  const box = $("#nama-cepat");
  if (!S.form) { box.hidden = true; return; }
  const pakai = new Set($$(".r-nama", $("#rows")).map((i) => kunci(i.value)).filter(Boolean));
  const pb = kunci($("#f-pembeli").value);
  const list = namaDikenal().filter((n) => n.key !== pb && !pakai.has(n.key)).slice(0, MAKS_NAMA_CEPAT);
  $("#nama-cepat-list").replaceChildren(...list.map((n) => h("button", {
    type: "button", class: "chip", "data-nama": n.nama, "aria-label": `Tambahin ${n.nama} ke yang nitip`,
  }, ava(n.nama, "kecil"), n.nama)));
  box.hidden = !list.length;
}
/* Masukin nama ke baris yang masih kosong, atau bikin baris baru. */
function pakaiNama(nama) {
  const kosong = [...$("#rows").children].find((row) => !$(".r-nama", row).value.trim() && !$(".r-pesan", row).value.trim() && !$(".r-nom", row).value.trim());
  const row = kosong || tambahBaris();
  $(".r-nama", row).value = nama;
  updForm();
}
function updForm() {
  const tgl = $("#f-tanggal").value;
  $("#form-tgl").textContent = parseTgl(tgl) ? tglPanjang(tgl) : "";
  const pilihan = $("#f-jenis").value;
  const auto = deteksi($("#f-beli").value) || $$(".r-pesan", $("#rows")).map((i) => deteksi(i.value)).find(Boolean) || "lainnya";
  const jenis = jenisValid(pilihan) ? pilihan : auto;
  const holder = $("#form-stk");
  if (holder.dataset.jenis !== jenis) { holder.replaceChildren(stiker(jenis, 60)); holder.dataset.jenis = jenis; }
  $("#f-jenis").options[0].textContent = `Auto (${labelJenis(auto)})`;
  $("#jenis-tebakan").textContent = jenisValid(pilihan) && pilihan !== auto ? `Auto-nya sih ${labelJenis(auto)}, tapi kamu pilih ${labelJenis(pilihan)}.` : "";
  $("#form").style.setProperty("--note", kertasBg(getRadio("warna")));
  renderNamaCepat();
  updTagihan();
}
function formError(msg, el) {
  const p = $("#form-error");
  p.textContent = msg || ""; p.hidden = !msg;
  if (el) el.focus();
}
function bukaForm(mode, id) {
  if (!bolehNulis()) return;
  const doc = mode === "ubah" ? cariDoc(id) : null;
  if (mode === "ubah" && !doc) return;
  const d = doc ? doc.data : null;
  S.form = { mode, id: doc ? id : null, asal: new Set(d ? baris(d).map((l) => l.id) : []) };
  $("#form-judul").textContent = d ? "Edit catatan" : "Catatan jajan baru";
  $("#btn-simpan").textContent = d ? "Simpan perubahan" : "Tempel catatan!";
  $("#f-pembeli").value = d ? rapikan(d.pembeli) : "";
  $("#f-beli").value = d ? rapikan(d.beli) : "";
  $("#f-jenis").value = d && jenisValid(d.jenis) ? d.jenis : "";
  $("#f-tanggal").value = d && parseTgl(d.tanggal) ? d.tanggal : S.tglPilih;
  setRadio("waktu", d && waktuValid(d.waktu) ? d.waktu : waktuSekarang());
  setRadio("warna", d && kertasValid(d.warna) ? d.warna : kertasAcak());
  $("#rows").replaceChildren();
  if (d) for (const l of baris(d)) tambahBaris(l);
  if (!$("#rows").children.length) tambahBaris();
  $("#biaya-rows").replaceChildren();
  for (const b of daftarBiaya(d)) tambahBiaya({ ...b, mode: b.persen ? "persen" : b.bagi });
  $("#f-harga-pembeli").value = d && angka(d.hargaPembeli) ? String(d.hargaPembeli) : "";
  $("#f-bulat").value = String(bulatanCatatan(d));
  $("#tf-rows").replaceChildren();
  for (const r of rekening(d)) tambahRekening(r);
  if (!$("#tf-rows").children.length) tambahRekening();
  formError("");
  updForm();
  const dlg = $("#dlg");
  if (!dlg.open) dlg.showModal();
  ($("#f-pembeli").value ? $("#f-beli") : $("#f-pembeli")).focus();
}
function tutupForm() {
  S.form = null;
  if (S.kalku && S.kalku.key.startsWith("r:")) S.kalku = null;
  const dlg = $("#dlg");
  if (dlg.open) dlg.close();
}

/* ---------- kalkulator mini ---------- */
const MAKS_BARANG = 20;
const tutupKalkuNote = (awalan) => { if (S.kalku && S.kalku.key.startsWith(awalan)) S.kalku = null; };
function kolomKalku(key) { // isi kolom nominal yang lagi dibantu kalkulator
  const [jenis, a, b] = key.split(":");
  if (jenis === "r") { const row = $(`#rows .row[data-id="${CSS.escape(a)}"]`); return row ? $(".r-nom", row).value : ""; }
  if (jenis === "e") return S.editing && S.editing.id === a && S.editing.lineId === b ? S.editing.value : "";
  return S.join && S.join.id === a ? S.join.nom : "";
}
/* Gambar ulang kalkulatornya, terus fokus ke `fk` (misal "k-nama:0"). */
function renderKalku(key, fk) {
  const [jenis, a] = key.split(":");
  if (jenis === "r") {
    for (const el of $$("#rows .kalku")) el.remove();
    for (const b of $$("#rows .btn-kalku")) b.setAttribute("aria-expanded", String(!!(S.kalku && S.kalku.key === b.dataset.kalku)));
    const row = $(`#rows .row[data-id="${CSS.escape(a)}"]`);
    if (S.kalku && S.kalku.key === key && row) {
      const box = buildKalku();
      row.append(box);
      const el = fk && $$("[data-fk]", box).find((x) => x.dataset.fk === fk);
      if (el) el.focus();
    } else if (row && fk) $(fk === "nom" ? ".r-nom" : ".btn-kalku", row).focus();
    return;
  }
  S.fokus = fk ? { id: a, fk: fk === "nom" ? (jenis === "e" ? "nom:" + key.split(":")[2] : "j-nom") : fk } : null;
  renderPapan();
}
function bukaKalku(key) {
  if (!bolehNulis()) return;
  const lama = S.kalku && S.kalku.key;
  const isi = kolomKalku(key).trim(), awal = parseNominal(isi) > 0 ? [{ nama: "", harga: isi }] : [];
  S.kalku = { key, items: [...awal, { nama: "", harga: "" }] };
  if (!awal.length) S.kalku.items.push({ nama: "", harga: "" });
  if (lama && lama !== key && lama.split(":")[0] !== key.split(":")[0]) renderKalku(lama); // yang lama di tempat lain ditutup
  renderKalku(key, `k-nama:${awal.length}`);
}
function tutupKalku(balikFokus) {
  const k = S.kalku;
  if (!k) return;
  S.kalku = null;
  renderKalku(k.key, balikFokus ? "nom" : "");
}
function aksiKalku(aksi, el) {
  const k = S.kalku;
  if (!k) return;
  if (aksi === "tutup") return tutupKalku(true);
  if (aksi === "tambah") {
    if (k.items.length >= MAKS_BARANG) { toast(`Maksimal ${MAKS_BARANG} barang ya.`); return; }
    k.items.push({ nama: "", harga: "" });
    return renderKalku(k.key, `k-nama:${k.items.length - 1}`);
  }
  if (aksi === "hapus") {
    const i = Number(el.closest(".kalku-row").dataset.i);
    k.items.splice(i, 1);
    if (!k.items.length) k.items.push({ nama: "", harga: "" });
    return renderKalku(k.key, `k-harga:${Math.min(i, k.items.length - 1)}`);
  }
  if (aksi === "pakai") pakaiKalku();
}
/* Totalnya masuk ke kolom nominal. Nama barangnya ngisi "nitip apa" kalau masih kosong. */
function pakaiKalku() {
  const k = S.kalku, { total, salah } = totalKalku(k.items);
  if (salah >= 0 || !total) return;
  const nama = k.items.map((it) => rapikan(it.nama)).filter(Boolean).join(", ").slice(0, 80);
  const [jenis, a, b] = k.key.split(":");
  S.kalku = null;
  if (jenis === "r") {
    const row = $(`#rows .row[data-id="${CSS.escape(a)}"]`);
    renderKalku(k.key);
    if (!row) return;
    const nom = $(".r-nom", row), ps = $(".r-pesan", row);
    nom.value = String(total);
    nom.dispatchEvent(new Event("input", { bubbles: true }));
    if (nama && !ps.value.trim()) { ps.value = nama; ps.dispatchEvent(new Event("input", { bubbles: true })); }
    nom.focus();
  } else if (jenis === "e") {
    if (!S.editing || S.editing.id !== a || S.editing.lineId !== b) return renderPapan();
    const l = cariBaris(a, b);
    S.editing.value = String(total);
    simpanNom(false, nama && l && !l.pesanan ? nama : "");
  } else if (S.join && S.join.id === a) {
    S.join.nom = String(total);
    if (nama && !rapikan(S.join.pesan)) S.join.pesan = nama;
    S.fokus = { id: a, fk: "j-nom" };
    renderPapan();
  }
}
async function simpanForm(ev) {
  ev.preventDefault();
  if (!S.form || !bolehNulis()) return;
  const pembeli = rapikan($("#f-pembeli").value).slice(0, 30);
  const beli = rapikan($("#f-beli").value).slice(0, 60);
  const tanggal = parseTgl($("#f-tanggal").value) ? $("#f-tanggal").value : S.tglPilih;
  if (!pembeli) return formError("Yang beli siapa nih? Isi dulu ya.", $("#f-pembeli"));
  if (!beli) return formError("Belinya apa? Isi dulu, misal Kopi Kenangan atau mie ayam.", $("#f-beli"));
  const orang = {}, seen = new Set();
  let urut = 0;
  for (const row of $("#rows").children) {
    const iNama = $(".r-nama", row), iNom = $(".r-nom", row);
    const nama = rapikan(iNama.value).slice(0, 30);
    const pesanan = rapikan($(".r-pesan", row).value).slice(0, 80);
    if (!nama && !iNom.value.trim() && !pesanan) continue;
    if (!nama) return formError("Ada yang namanya masih kosong tuh.", iNama);
    const k = kunci(nama);
    if (k === kunci(pembeli)) return formError(`${nama} kan yang beli, gak usah masuk daftar nitip.`, iNama);
    if (seen.has(k)) return formError(`${nama} ketulis dua kali nih, gabungin aja jadi satu.`, iNama);
    seen.add(k);
    const j = parseNominal(iNom.value);
    if (Number.isNaN(j)) return formError(`Nominal “${iNom.value.trim()}” gak kebaca. Coba tulis 25000 atau 25k.`, iNom);
    orang[row.dataset.id] = { nama, pesanan, jumlah: j, lunas: j != null && j > 0 && row.dataset.lunas === "1", urut: ++urut };
    if (row.dataset.bayar) orang[row.dataset.id].bayar = Number(row.dataset.bayar); // catatan bayar dari tombol ± jangan ilang
  }
  const transfer = [];
  for (const row of $("#tf-rows").children) {
    const r = { nama: rapikan($(".t-nama", row).value).slice(0, 40), jenis: rapikan($(".t-jenis", row).value).slice(0, 30), nomor: rapikan($(".t-nomor", row).value).slice(0, 40) };
    if (!r.nama && !r.jenis && !r.nomor) continue;
    if (!r.jenis && !r.nomor) return formError("Transfer ke mana? Isi bank/e-wallet atau nomornya dulu ya.", $(".t-jenis", row));
    transfer.push(r);
  }
  const by = bacaBiayaForm();
  if (by.err) return formError(by.err[0], by.err[1]);
  const hpTeks = $("#f-harga-pembeli").value, hp = parseNominal(hpTeks);
  if (by.list.length && Number.isNaN(hp)) return formError(`Pesanan yang beli “${hpTeks.trim()}” gak kebaca. Coba tulis 25000 atau 25k.`, $("#f-harga-pembeli"));
  const isi = {
    tanggal, waktu: getRadio("waktu"), beli, jenis: jenisValid($("#f-jenis").value) ? $("#f-jenis").value : "",
    pembeli, warna: getRadio("warna") || "kuning", orang,
  };
  if (by.list.length) {
    isi.biaya = by.list;
    if (hp > 0) isi.hargaPembeli = hp;
    const bl = Number($("#f-bulat").value);
    if (bl !== 100 && BULATAN.includes(bl)) isi.bulat = bl;
  }
  if (transfer.length) isi.transfer = transfer.slice(0, MAKS_REKENING);
  const now = Date.now();
  const btn = $("#btn-simpan");
  btn.disabled = true;
  try {
    let id, ok;
    if (S.form.mode === "ubah") {
      id = S.form.id;
      const lama = cariDoc(id);
      if (!lama) return formError("Yah, catatan ini udah dihapus orang lain.");
      // Orang yang ikut nitip pas form ini lagi kebuka jangan sampai ilang.
      for (const l of baris(lama.data)) {
        if (!S.form.asal.has(l.id) && !orang[l.id] && !seen.has(kunci(l.nama)))
          orang[l.id] = { nama: l.nama, pesanan: l.pesanan, jumlah: l.harga, lunas: l.lunasAsli, urut: ++urut, ...(l.bayar != null ? { bayar: l.bayar } : {}) };
      }
      const beda = bedaCatatan(lama.data, isi);
      const body = { ...isi, dibuat: Number(lama.data.dibuat) || now, diubah: now, riwayat: riwayatPlus(lama.data, beda ? `ngedit: ${beda}` : "") };
      if (lama.data.contoh === true) body.contoh = true;
      ok = await aman(id, () => S.store.set(id, body), "Sip, udah kesimpen!");
    } else {
      id = S.store.newId();
      S.baruId = id;
      const riwayat = { [idRiwayat()]: entriRiwayat("bikin catatan") };
      ok = await aman(id, () => S.store.set(id, { ...isi, dibuat: now, diubah: now, riwayat }), "Catatan udah nempel!");
      if (!ok) S.baruId = null;
      else setTimeout(() => { if (S.baruId === id) S.baruId = null; }, 1500);
    }
    if (ok) {
      const d = parseTgl(tanggal);
      S.tglPilih = tanggal; S.bulan = [d.getFullYear(), d.getMonth()];
      S.scrollTo = id;
      tutupForm();
      renderSemua();
    }
  } finally { btn.disabled = false; }
}

/* ---------- kalender ---------- */
function pilihTanggal(iso, gulir) {
  const d = parseTgl(iso);
  if (!d) return;
  S.tglPilih = iso; S.join = null; S.editing = null; S.bayar = null;
  tutupKalkuNote("e:"); tutupKalkuNote("j:");
  S.bulan = [d.getFullYear(), d.getMonth()];
  try { history.replaceState(null, "", "#" + iso); } catch { /* abaikan */ }
  renderKalender();
  renderPapan();
  if (gulir && matchMedia("(max-width: 1023px)").matches)
    $("#papan-wrap").scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "start" });
}
function geserBulan(n) {
  const d = new Date(S.bulan[0], S.bulan[1] + n, 1);
  S.bulan = [d.getFullYear(), d.getMonth()];
  renderKalender();
}
/* `langsung` = lompat tanpa animasi (dipakai pas web baru kebuka dari link catatan). */
function lihatCatatan(id, langsung) {
  const doc = cariDoc(id);
  if (!doc) return;
  pilihTanggal(doc.data.tanggal, false);
  const el = $(`#papan .note[data-id="${CSS.escape(id)}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: langsung || reduceMotion() ? "auto" : "smooth", block: "center" });
  el.classList.remove("sorot"); void el.offsetWidth; el.classList.add("sorot");
  setTimeout(() => el.classList.remove("sorot"), 1500);
  const t = el.querySelector(".isi, [data-act]");
  if (t) t.focus({ preventScroll: true });
}

/* ---------- aksi di sticky note ---------- */
function cariBaris(id, lineId) { const d = cariDoc(id); return d ? baris(d.data).find((l) => l.id === lineId) : null; }
function fokusDi(id, fk) {
  const note = $(`#papan .note[data-id="${CSS.escape(id)}"]`);
  const el = note && $$("[data-fk]", note).find((e) => e.dataset.fk === fk);
  if (el) el.focus();
}
function mulaiEditNom(id, lineId) {
  const l = cariBaris(id, lineId);
  if (!l || !bolehNulis()) return;
  S.editing = { id, lineId, value: l.harga == null ? "" : String(l.harga) }; // yang diedit harga, tagihan dihitung ulang
  S.fokus = { id, fk: "nom:" + lineId };
  renderPapan();
}
function batalNom() {
  const ed = S.editing; if (!ed) return;
  S.editing = null;
  tutupKalkuNote("e:");
  S.fokus = { id: ed.id, fk: "isi:" + ed.lineId };
  renderPapan();
}
/* `pesananBaru` diisi dari kalkulator mini kalau "nitip apa"-nya masih kosong. */
function simpanNom(dariBlur, pesananBaru) {
  const ed = S.editing; if (!ed) return;
  const j = parseNominal(ed.value);
  if (Number.isNaN(j)) {
    toast(`Nominal “${ed.value.trim()}” gak kebaca. Coba tulis 25000, 25k, atau 10k+5k.`);
    if (dariBlur) { S.editing = null; tutupKalkuNote("e:"); renderPapan(); }
    return;
  }
  S.editing = null;
  tutupKalkuNote("e:");
  const l = cariBaris(ed.id, ed.lineId);
  S.fokus = dariBlur ? null : { id: ed.id, fk: "isi:" + ed.lineId };
  renderPapan();
  if (!l || (j === l.harga && !pesananBaru)) return;
  const p = "orang." + ed.lineId + ".";
  const paths = { [p + "jumlah"]: j, diubah: Date.now() };
  if (pesananBaru) paths[p + "pesanan"] = pesananBaru;
  if (j == null || j === 0) paths[p + "lunas"] = false;
  tambahRiwayat(paths, cariDoc(ed.id).data, j == null ? `ngosongin nominal ${l.nama}` : j === 0 ? `nandain ${l.nama} ditraktir`
    : `${l.harga == null ? "ngisi" : "ganti"} nominal ${l.nama}: ${rp(j)}`);
  aman(ed.id, () => S.store.update(ed.id, paths),
    j == null ? `Nominal ${l.nama} dikosongin` : j === 0 ? `${l.nama} ditraktir, asik!` : `Nominal ${l.nama} jadi ${rp(j)}`);
}
/* Tanda lunas. Yang simpel cukup tandanya; kalau udah ada bayaran atau kepotong simpanan, `bayar`-nya ikut dipasin sama sisanya. */
function pathsLunas(lineId, l, v) {
  const p = "orang." + lineId + ".";
  if (!v) return { [p + "lunas"]: false, ...(l.bayar != null ? { [p + "bayar"]: HAPUS_FIELD } : {}) };
  if (l.bayar == null && !l.ketutup) return { [p + "lunas"]: true };
  return { [p + "lunas"]: true, [p + "bayar"]: (l.bayar || 0) + l.sisa };
}
function toggleLunas(id, lineId) {
  const l = cariBaris(id, lineId);
  if (!l || l.jumlah == null || !bolehNulis()) return;
  const v = !l.lunas;
  S.fokus = { id, fk: "lunas:" + lineId };
  const paths = tambahRiwayat({ ...pathsLunas(lineId, l, v), diubah: Date.now() }, cariDoc(id).data,
    v ? `nandain ${l.nama} lunas` : `batalin lunas ${l.nama}`);
  aman(id, () => S.store.update(id, paths), v ? `${l.nama} lunas, mantap!` : `${l.nama} balik ke belum lunas`);
}
/* Tombol ±: catat dibayar berapa, kalau lebih atau kurang dari tagihannya. */
function mulaiBayar(id, lineId) {
  if (S.bayar && S.bayar.id === id && S.bayar.lineId === lineId) { tutupBayar(); return; }
  const l = cariBaris(id, lineId);
  if (!l || l.jumlah == null || !bolehNulis()) return;
  S.bayar = { id, lineId, value: l.bayar != null ? String(l.bayar) : "" };
  S.editing = null;
  S.fokus = { id, fk: "bayar-edit:" + lineId };
  renderPapan();
}
function tutupBayar() {
  const b = S.bayar;
  if (!b) return;
  S.bayar = null;
  S.fokus = { id: b.id, fk: "pm:" + b.lineId };
  renderPapan();
}
/* Update tulisan "lebih/kurang" pas ngetik, tanpa gambar ulang catatannya. */
function updRamalBayar(form) {
  const b = S.bayar, doc = b && cariDoc(b.id);
  if (!doc) return;
  const r = ramalTeks(doc.data, b.lineId, b.value), el = $(".n-bayar-ramal", form);
  el.textContent = r.teks;
  el.className = "n-bayar-ramal " + r.jenis;
}
function simpanBayar() {
  const b = S.bayar;
  if (!b) return;
  const j = parseNominal(b.value);
  if (Number.isNaN(j)) { toast(`Nominal “${b.value.trim()}” gak kebaca. Coba tulis 57000 atau 57k.`); return; }
  const doc = cariDoc(b.id), l = cariBaris(b.id, b.lineId);
  S.bayar = null;
  S.fokus = { id: b.id, fk: "pm:" + b.lineId };
  renderPapan();
  if (!doc || !l || (j || null) === l.bayar) return;
  const p = "orang." + b.lineId + ".";
  const paths = { diubah: Date.now() };
  let teks, pesan;
  if (!j) {
    paths[p + "bayar"] = HAPUS_FIELD;
    paths[p + "lunas"] = false;
    teks = `hapus catatan bayar ${l.nama}`;
    pesan = `Catatan bayar ${l.nama} dihapus`;
  } else {
    const r = ramalBayar(doc.data, b.lineId, j);
    paths[p + "bayar"] = j;
    paths[p + "lunas"] = j >= l.jumlah;
    teks = `nyatet ${l.nama} bayar ${rp(j)}. ${r.teks}`;
    pesan = `${l.nama} bayar ${rp(j)}. ${r.teks}`;
  }
  tambahRiwayat(paths, doc.data, teks);
  aman(b.id, () => S.store.update(b.id, paths), pesan);
}
/* Simpanannya dibalikin ke orangnya: bayaran yang kelebihan dikurangin, mulai dari yang paling baru. */
async function balikinSimpanan(dk, pk) {
  const p = bukuBayar().simpanan.find((x) => x.key === dk && x.pk === pk);
  if (!p || !bolehNulis()) return;
  const jumlah = p.simpanan;
  let sisa = jumlah, semua = true;
  for (const b of [...p.baris].reverse()) {
    const lebih = b.masuk - (b.tagihan || 0), doc = cariDoc(b.docId);
    if (sisa <= 0 || lebih <= 0 || !doc) continue;
    const t = Math.min(sisa, lebih);
    sisa -= t;
    const paths = tambahRiwayat({ [`orang.${b.lineId}.bayar`]: b.masuk - t, diubah: Date.now() }, doc.data, `balikin simpanan ${p.nama} ${rp(t)}`);
    semua = (await aman(b.docId, () => S.store.update(b.docId, paths))) && semua;
  }
  if (semua) toast(`Simpanan ${p.nama} ${rp(jumlah)} udah dibalikin`);
}
function bukaJoin(id) {
  if (!bolehNulis()) return;
  S.join = { id, nama: S.aku || "", pesan: "", nom: "" };
  S.fokus = { id, fk: S.aku ? "j-pesan" : "j-nama" };
  renderPapan();
}
function tutupJoin(id) { S.join = null; tutupKalkuNote("j:"); S.fokus = { id, fk: "ikut" }; renderPapan(); }
async function simpanJoin(id) {
  const j = S.join;
  if (!j || j.id !== id) return;
  const doc = cariDoc(id);
  if (!doc) { S.join = null; renderPapan(); return; }
  const nama = rapikan(j.nama).slice(0, 30), pesanan = rapikan(j.pesan).slice(0, 80);
  if (!nama) { toast("Namamu siapa? Isi dulu ya."); fokusDi(id, "j-nama"); return; }
  const k = kunci(nama);
  if (k === kunci(doc.data.pembeli)) { toast(`${nama} kan yang beli, masa nitip ke diri sendiri, wkwk.`); fokusDi(id, "j-nama"); return; }
  if (baris(doc.data).some((l) => kunci(l.nama) === k)) { toast(`${nama} udah ada di sini. Nominalnya isi langsung di daftar aja.`); fokusDi(id, "j-nama"); return; }
  const jml = parseNominal(j.nom);
  if (Number.isNaN(jml)) { toast(`Nominal “${j.nom.trim()}” gak kebaca. Coba tulis 25000 atau 25k.`); fokusDi(id, "j-nom"); return; }
  const lineId = idBaru();
  if (!S.aku) setAku(nama);
  tutupJoin(id);
  const paths = tambahRiwayat({
    ["orang." + lineId]: { nama, pesanan, jumlah: jml, lunas: false, urut: Date.now() }, diubah: Date.now(),
  }, doc.data, `ikut nitip${pesanan ? ` (${pesanan})` : ""}${jml == null ? "" : jml === 0 ? ", ditraktir" : `, ${rp(jml)}`}`, nama);
  await aman(id, () => S.store.update(id, paths), `${nama} ikut nitip!`);
}
let confirmT;
function setConfirm(c) {
  S.confirm = c;
  clearTimeout(confirmT);
  if (c) confirmT = setTimeout(() => { if (S.confirm === c) { S.confirm = null; renderRekap(); renderPapan(); } }, 5000);
}
function mintaHapus(id) { setConfirm({ kind: "hapus", id }); S.fokus = { id, fk: "hapus-yakin" }; renderPapan(); }
async function hapus(id) {
  setConfirm(null);
  if (S.form && S.form.id === id) tutupForm();
  if (S.join && S.join.id === id) S.join = null;
  if (!(await aman(id, () => S.store.remove(id), "Catatan udah dicopot"))) renderPapan();
}

/* ---------- tiket "yang masih nyangkut" ---------- */
function pilihTiket(id) {
  const tampil = new Set(tiketTampil(daftarTiket()).map((t) => t.id));
  if (tampil.has(id)) tampil.delete(id);
  else if (tampil.size >= MAKS_TIKET) { toast(`Maks ${MAKS_TIKET} tiket ya, lepas satu dulu.`); return; }
  else tampil.add(id);
  S.tiket = tampil;
  renderRekap();
}
async function lunasinBaris(id, lineId) {
  const l = cariBaris(id, lineId);
  if (!l || l.jumlah == null || !bolehNulis()) return;
  const paths = tambahRiwayat({ ...pathsLunas(lineId, l, true), diubah: Date.now() }, cariDoc(id).data, `nandain ${l.nama} lunas`);
  await aman(id, () => S.store.update(id, paths), `${l.nama} lunas, mantap!`);
}

/* ---------- foto di papan ---------- */
const MAKS_FOTO_BYTES = 1400000, MAKS_FOTO_TANGGAL = 12;
function muatGambar(file) {
  return new Promise((ok, gagal) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => ok({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error("gambar nggak kebaca")); };
    img.src = url;
  });
}
/* Dikecilin di browser dulu (JPEG, maks 1600px) biar hemat tempat. Data lokasi di dalam foto ikut kebuang. */
async function kecilinFoto(file) {
  const { img, url } = await muatGambar(file);
  try {
    for (const [maks, kualitas] of [[1600, 0.82], [1280, 0.72], [1024, 0.6]]) {
      const r = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.round(img.naturalWidth * r), t = Math.round(img.naturalHeight * r);
      const c = document.createElement("canvas");
      c.width = w; c.height = t;
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; // gambar transparan jadi putih, bukan hitam
      g.fillRect(0, 0, w, t);
      g.drawImage(img, 0, 0, w, t);
      const blob = await new Promise((selesai) => c.toBlob(selesai, "image/jpeg", kualitas));
      if (blob && blob.size <= MAKS_FOTO_BYTES) return { blob, w, t };
    }
  } finally { URL.revokeObjectURL(url); }
  throw new Error("fotonya kegedean");
}
const bisaTempelFoto = () => !!(S.store && S.store.foto) && bolehNulis();
async function tempelFoto(files) {
  if (!bisaTempelFoto()) return;
  const tanggal = S.tglPilih;
  let daftar = [...files].filter((f) => !f.type || f.type.startsWith("image/"));
  if (!daftar.length) { toast("Itu bukan foto. Pilih gambar ya."); return; }
  const muat = MAKS_FOTO_TANGGAL - S.foto.filter((f) => f.data.tanggal === tanggal).length - S.fotoNaik.filter((n) => n.tanggal === tanggal).length;
  if (muat <= 0) { toast(`Satu tanggal maksimal ${MAKS_FOTO_TANGGAL} foto. Copot yang lain dulu ya.`); return; }
  if (daftar.length > muat) { toast(`Cuma muat ${muat} foto lagi di tanggal ini.`); daftar = daftar.slice(0, muat); }
  const naik = daftar.map((file) => ({ id: S.store.newId(), tanggal, url: "", file }));
  S.fotoNaik.push(...naik);
  renderFoto();
  let berhasil = 0;
  for (const n of naik) {
    try {
      const { blob, w, t } = await kecilinFoto(n.file);
      n.url = URL.createObjectURL(blob);
      S.fotoLokal.set(n.id, n.url);
      renderFoto();
      await S.store.foto.tempel(n.id, blob, { tanggal, oleh: S.aku || "", w, h: t });
      berhasil++;
    } catch (e) {
      console.warn("Nitip Yuk: gagal nempel foto", e);
      toast(e && e.code ? e.message : "Foto itu nggak kebaca browser. Coba JPG atau PNG ya.");
      if (n.url) { URL.revokeObjectURL(n.url); S.fotoLokal.delete(n.id); }
    }
    S.fotoNaik = S.fotoNaik.filter((x) => x !== n);
    renderFoto();
  }
  if (berhasil) toast(berhasil > 1 ? `${berhasil} foto udah nempel!` : "Fotonya udah nempel!");
}
let fotoYakinT;
function resetHapusFoto() {
  clearTimeout(fotoYakinT);
  const b = $("#foto-hapus");
  b.dataset.yakin = "";
  b.textContent = "Copot foto";
  b.classList.remove("solid");
}
function bukaFoto(id) {
  const f = S.foto.find((x) => x.id === id);
  if (!f) return;
  S.fotoBuka = id;
  const img = $("#foto-besar");
  img.src = S.fotoLokal.get(id) || S.store.foto.alamat(id);
  img.alt = f.data.ket || "Foto di papan";
  const ket = $("#foto-ket");
  ket.value = f.data.ket || "";
  ket.disabled = !bolehNulis();
  $("#foto-hapus").hidden = !bolehNulis();
  resetHapusFoto();
  $("#foto-info").textContent = [f.data.oleh ? `Ditempel ${f.data.oleh}` : "", f.data.dibuat ? waktuRiwayat(f.data.dibuat) : ""].filter(Boolean).join(" · ");
  $("#dlg-foto").showModal();
}
/* Keterangan kesimpen pas kolomnya ditinggal atau fotonya ditutup. */
async function simpanKetFoto() {
  const id = S.fotoBuka, f = S.foto.find((x) => x.id === id);
  if (!f || !bolehNulis()) return;
  const ket = rapikan($("#foto-ket").value).slice(0, 60);
  if (ket === (f.data.ket || "")) return;
  try { await S.store.foto.ubah(id, ket); }
  catch (e) { gagal(e); }
}
async function copotFoto() {
  const id = S.fotoBuka, b = $("#foto-hapus");
  if (!id || !bolehNulis()) return;
  if (!b.dataset.yakin) {
    b.dataset.yakin = "1";
    b.textContent = "Yakin, copot!";
    b.classList.add("solid");
    fotoYakinT = setTimeout(resetHapusFoto, 5000);
    return;
  }
  resetHapusFoto();
  S.fotoBuka = null; // biar pas nutup nggak nyimpen keterangan foto yang udah dicopot
  $("#dlg-foto").close();
  try { await S.store.foto.copot(id); toast("Fotonya udah dicopot"); }
  catch (e) { gagal(e); }
}

/* ---------- copas pengingat ---------- */
async function keClipboard(teks) {
  try { await navigator.clipboard.writeText(teks); return true; } catch { return false; }
}
/* Buka kotak copas. `teksKhusus` diisi kalau copy otomatis gagal, biar bisa disalin manual. */
function bukaSalin(teksKhusus) {
  S.salin = { orang: "", edited: false, ids: "" };
  renderSalin(true);
  $("#salin-box").hidden = false;
  $("#btn-salin").setAttribute("aria-expanded", "true");
  if (teksKhusus) {
    const ta = $("#salin-teks");
    ta.value = teksKhusus;
    S.salin.edited = true;
    $("#salin-box").scrollIntoView({ behavior: reduceMotion() ? "auto" : "smooth", block: "center" });
    ta.focus({ preventScroll: true });
    ta.select();
  } else $("#salin-salin").focus();
}
function tutupSalin() {
  S.salin = null;
  $("#salin-box").hidden = true;
  $("#btn-salin").setAttribute("aria-expanded", "false");
}
async function salinDariBox() {
  const ta = $("#salin-teks");
  if (!ta.value.trim()) { toast("Belum ada tiket yang mau di-reminder."); return; }
  if (await keClipboard(ta.value)) { toast("Udah ke-copy! Tinggal paste di grup."); return; }
  ta.focus(); ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  toast(ok ? "Udah ke-copy! Tinggal paste di grup." : "Pesannya udah diblok, tinggal Ctrl+C.");
}
async function ingetinCatatan(id) {
  const doc = cariDoc(id);
  if (!doc) return;
  const teks = pesanCatatan(id);
  const kosong = hitung(doc.data).st === "kosong";
  if (await keClipboard(teks)) toast(kosong ? "Ajakan nitip ke-copy! Tinggal paste di grup." : "Reminder catatan ini ke-copy! Tinggal paste di grup.");
  else bukaSalin(teks);
}

/* ---------- event ---------- */
function pasangEvent() {
  setRadio("tema", document.documentElement.dataset.theme || "light");
  for (const r of $$('input[name="tema"]')) r.addEventListener("change", () => {
    document.documentElement.dataset.theme = r.value;
    lsSet("nitipdong.tema", r.value);
  });

  $("#kal-grid").addEventListener("click", (e) => { const b = e.target.closest("[data-tgl]"); if (b) pilihTanggal(b.dataset.tgl, true); });
  $("#kal-grid").addEventListener("keydown", (e) => {
    const b = e.target.closest("[data-tgl]");
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!b || n == null) return;
    e.preventDefault();
    const d = parseTgl(b.dataset.tgl); d.setDate(d.getDate() + n);
    pilihTanggal(isoLokal(d), false);
    const nb = $(`#kal-grid [data-tgl="${isoLokal(d)}"]`);
    if (nb) nb.focus();
  });
  $("#kal-prev").addEventListener("click", () => geserBulan(-1));
  $("#kal-next").addEventListener("click", () => geserBulan(1));
  $("#kal-hariini").addEventListener("click", () => pilihTanggal(isoLokal(new Date()), false));

  const papan = $("#papan");
  papan.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]");
    const note = b && b.closest(".note[data-id]");
    if (!note) return;
    const id = note.dataset.id, a = b.dataset.act;
    if (a === "edit-nom") mulaiEditNom(id, b.dataset.line);
    else if (a === "lunas") toggleLunas(id, b.dataset.line);
    else if (a === "bayar") mulaiBayar(id, b.dataset.line);
    else if (a === "bayar-batal") tutupBayar();
    else if (a === "ikut") bukaJoin(id);
    else if (a === "ikut-batal") tutupJoin(id);
    else if (a === "ingetin") ingetinCatatan(id);    else if (a === "riwayat") {
      if (S.riwayatBuka.has(id)) S.riwayatBuka.delete(id); else S.riwayatBuka.add(id);
      S.fokus = { id, fk: "riwayat" };
      renderPapan();
    }
    else if (a === "ubah") bukaForm("ubah", id);
    else if (a === "hapus") mintaHapus(id);
    else if (a === "hapus-yakin") hapus(id);
    else if (a === "hapus-batal") { setConfirm(null); S.fokus = { id, fk: "hapus" }; renderPapan(); }
  });
  papan.addEventListener("submit", (e) => {
    const f = e.target.closest(".n-join");
    if (f) { e.preventDefault(); simpanJoin(f.dataset.id); return; }
    if (e.target.closest(".n-bayar-edit")) { e.preventDefault(); simpanBayar(); }
  });
  papan.addEventListener("input", (e) => {
    const t = e.target;
    if (t.classList.contains("nom-edit")) { if (S.editing) S.editing.value = t.value; return; }
    if (t.classList.contains("bayar-edit")) { if (S.bayar) { S.bayar.value = t.value; updRamalBayar(t.closest(".n-bayar-edit")); } return; }
    if (!S.join) return;
    if (t.classList.contains("j-nama")) S.join.nama = t.value;
    else if (t.classList.contains("j-pesan")) S.join.pesan = t.value;
    else if (t.classList.contains("j-nom")) S.join.nom = t.value;
  });
  papan.addEventListener("keydown", (e) => {
    const t = e.target;
    if (t.classList.contains("nom-edit")) {
      if (e.key === "Enter") { e.preventDefault(); simpanNom(false); }
      else if (e.key === "Escape") { e.preventDefault(); batalNom(); }
    } else if (t.closest(".kalku")) return; // diurus sama kalkulatornya sendiri
    else if (e.key === "Escape" && t.closest(".n-join")) { e.preventDefault(); tutupJoin(t.closest(".note").dataset.id); }
    else if (e.key === "Escape" && t.closest(".n-bayar-edit")) { e.preventDefault(); tutupBayar(); }
  });
  papan.addEventListener("focusout", (e) => {
    if (!e.target.classList.contains("nom-edit") || !S.editing || S.rebuilding) return;
    const ke = e.relatedTarget;
    if (ke && ke.closest && ke.closest(".btn-kalku, .kalku")) return; // pindah ke kalkulator, jangan disimpan dulu
    simpanNom(true);
  });
  // Kalkulator mini (di form, di isi nominal, dan di "aku nitip juga")
  document.addEventListener("mousedown", (e) => { if (e.target.closest && e.target.closest(".btn-kalku")) e.preventDefault(); }); // fokus tetap di kolom nominal
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-kalku]");
    if (b) { e.preventDefault(); if (S.kalku && S.kalku.key === b.dataset.kalku) tutupKalku(true); else bukaKalku(b.dataset.kalku); return; }
    const a = e.target.closest && e.target.closest("[data-kalku-aksi]");
    if (a) { e.preventDefault(); aksiKalku(a.dataset.kalkuAksi, a); }
  });
  document.addEventListener("input", (e) => {
    const t = e.target, box = t.closest && t.closest(".kalku");
    if (!box || !S.kalku) return;
    const it = S.kalku.items[Number(t.closest(".kalku-row").dataset.i)];
    if (!it) return;
    if (t.classList.contains("k-nama")) it.nama = t.value;
    else if (t.classList.contains("k-harga")) { it.harga = t.value; updKalkuTotal(box); }
  });
  document.addEventListener("keydown", (e) => {
    const t = e.target, box = t.closest && t.closest(".kalku");
    if (!box || !S.kalku) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); tutupKalku(true); return; }
    if (e.key !== "Enter" || t.tagName !== "INPUT") return;
    e.preventDefault(); // jangan sampai ke-submit form-nya
    const row = t.closest(".kalku-row"), i = Number(row.dataset.i);
    if (t.classList.contains("k-nama")) { $(".k-harga", row).focus(); return; }
    const next = row.nextElementSibling;
    if (next) $(".k-nama", next).focus();
    else aksiKalku("tambah");
  }, true);

  // Tiket "yang masih nyangkut"
  $("#rekap-body").addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const { act, id, line } = b.dataset;
    if (act === "pilih-tiket") pilihTiket(id);
    else if (act === "lihat") lihatCatatan(id);
    else if (act === "copas") ingetinCatatan(id);
    else if (act === "isi") { lihatCatatan(id); mulaiEditNom(id, line); }
    else if (act === "lunasin" && bolehNulis()) {
      if (S.confirm && S.confirm.kind === "lunasin" && S.confirm.id === id && S.confirm.line === line) { setConfirm(null); lunasinBaris(id, line); }
      else setConfirm({ kind: "lunasin", id, line });
      renderRekap();
    }
    else if (act === "balikin" && bolehNulis()) {
      const { dk, pk } = b.dataset;
      if (S.confirm && S.confirm.kind === "simpanan" && S.confirm.dk === dk && S.confirm.pk === pk) { setConfirm(null); balikinSimpanan(dk, pk); }
      else setConfirm({ kind: "simpanan", dk, pk });
      renderRekap();
    }
  });
  // Foto di papan: klik buat lihat gede; nempelnya lewat tombol, seret file ke papan, atau tempel dari clipboard
  $("#papan-foto").addEventListener("click", (e) => {
    const f = e.target.closest("[data-foto]");
    if (f) bukaFoto(f.dataset.foto);
  });
  $("#foto-file").addEventListener("change", (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    tempelFoto(files);
  });
  const wrap = $("#papan-wrap");
  const adaFile = (e) => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
  wrap.addEventListener("dragover", (e) => { if (bisaTempelFoto() && adaFile(e)) { e.preventDefault(); wrap.classList.add("seret"); } });
  wrap.addEventListener("dragleave", (e) => { if (!wrap.contains(e.relatedTarget)) wrap.classList.remove("seret"); });
  wrap.addEventListener("drop", (e) => {
    wrap.classList.remove("seret");
    if (!bisaTempelFoto() || !adaFile(e)) return;
    e.preventDefault();
    tempelFoto(e.dataTransfer.files);
  });
  document.addEventListener("paste", (e) => {
    const t = e.target, lagiNgetik = t && t.closest && t.closest("input,textarea,select,[contenteditable]");
    if (lagiNgetik || document.querySelector("dialog[open]") || !bisaTempelFoto()) return;
    const files = [...((e.clipboardData && e.clipboardData.files) || [])].filter((f) => f.type.startsWith("image/"));
    if (files.length) { e.preventDefault(); tempelFoto(files); }
  });
  // Foto gede
  const dlgFoto = $("#dlg-foto");
  $("#foto-x").addEventListener("click", () => dlgFoto.close());
  dlgFoto.addEventListener("click", (e) => { if (e.target === dlgFoto) dlgFoto.close(); });
  dlgFoto.addEventListener("close", () => { simpanKetFoto(); S.fotoBuka = null; });
  $("#foto-ket").addEventListener("change", simpanKetFoto);
  $("#foto-ket").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
  $("#foto-hapus").addEventListener("click", copotFoto);
  $("#aku-select").addEventListener("change", (e) => { setAku(e.target.value); renderRekap(); });

  // Copas pengingat
  $("#btn-salin").addEventListener("click", () => (S.salin ? tutupSalin() : bukaSalin()));
  $("#salin-orang").addEventListener("change", (e) => {
    if (!S.salin) return;
    S.salin.orang = e.target.value; S.salin.edited = false;
    renderSalin(true);
  });
  $("#salin-teks").addEventListener("input", () => { if (S.salin) S.salin.edited = true; });
  $("#salin-salin").addEventListener("click", salinDariBox);
  $("#salin-tutup").addEventListener("click", () => { tutupSalin(); $("#btn-salin").focus(); });

  // Form catatan baru / edit
  $("#btn-baru").addEventListener("click", () => bukaForm("baru"));
  $("#btn-foto").addEventListener("click", () => { if (bisaTempelFoto()) $("#foto-file").click(); });
  $("#btn-batal").addEventListener("click", tutupForm);
  $("#btn-x").addEventListener("click", tutupForm);
  // Klik di luar sticky note (latar gelap) = gak jadi. Cuma kalau klik-nya mulai & selesai di luar,
  // biar nge-blok teks terus mouse kelewat keluar nggak bikin form ketutup.
  let tekanDiLuar = false;
  $("#dlg").addEventListener("pointerdown", (e) => { tekanDiLuar = e.target === e.currentTarget; });
  $("#dlg").addEventListener("click", (e) => { if (e.target === e.currentTarget && tekanDiLuar) tutupForm(); tekanDiLuar = false; });
  $("#dlg").addEventListener("close", () => { if (!$("#dlg").open) S.form = null; });
  $("#form").addEventListener("submit", simpanForm);
  $("#f-beli").addEventListener("input", updForm);
  $("#f-jenis").addEventListener("change", updForm);
  $("#f-tanggal").addEventListener("input", updForm);
  $("#f-warna").addEventListener("change", updForm);
  $("#btn-tambah-baris").addEventListener("click", () => { $(".r-nama", tambahBaris()).focus(); });
  $("#rows").addEventListener("input", (e) => {
    const t = e.target;
    if (t.closest(".kalku")) return;
    if (t.classList.contains("r-pesan")) { updForm(); return; }
    if (t.classList.contains("r-nama")) renderNamaCepat();
    updTagihan();
  });
  $("#f-pembeli").addEventListener("input", () => { renderNamaCepat(); updTagihan(); });
  // Biaya tambahan: tombol "+ Ongkir" dkk, tanda +/−, hapus
  $("#biaya").addEventListener("click", (e) => {
    const t = e.target, preset = t.closest("[data-biaya]");
    if (preset) {
      if ($("#biaya-rows").children.length >= MAKS_BIAYA) { toast(`Biaya tambahan maksimal ${MAKS_BIAYA} ya.`); return; }
      const p = PRESET_BIAYA[preset.dataset.biaya] || PRESET_BIAYA.lain;
      const row = tambahBiaya(p);
      updTagihan();
      const f = $(p.nama ? ".b-nilai" : ".b-nama", row);
      f.focus(); f.select();
      return;
    }
    const row = t.closest(".b-row"); if (!row) return;
    if (t.closest(".b-tanda")) { row.dataset.kurang = row.dataset.kurang === "1" ? "0" : "1"; tandaBiaya(row); updTagihan(); }
    else if (t.closest(".r-hapus")) {
      const next = row.nextElementSibling || row.previousElementSibling;
      row.remove();
      updTagihan();
      (next ? $(".b-nilai", next) : $("#biaya [data-biaya]")).focus();
    }
  });
  $("#biaya").addEventListener("input", (e) => {
    const t = e.target, row = t.closest(".b-row");
    // Ngetik "11%" langsung jadi mode persen
    if (row && t.classList.contains("b-nilai") && /%\s*$/.test(t.value) && $(".b-mode", row).value !== "persen") $(".b-mode", row).value = "persen";
    if (row) tandaBiaya(row);
    updTagihan();
  });
  $("#biaya").addEventListener("change", updTagihan);
  $("#nama-cepat-list").addEventListener("click", (e) => {
    const b = e.target.closest("[data-nama]"); if (!b) return;
    const i = [...b.parentElement.children].indexOf(b), pakaiKeyboard = b.matches(":focus-visible");
    pakaiNama(b.dataset.nama);
    // Pakai keyboard: fokus pindah ke nama berikutnya, biar bisa langsung Enter lagi
    if (!pakaiKeyboard) return;
    const sisa = $("#nama-cepat-list").children;
    (sisa.length ? sisa[Math.min(i, sisa.length - 1)] : $("#btn-tambah-baris")).focus();
  });
  $("#rows").addEventListener("click", (e) => {
    const b = e.target.closest(".r-hapus"); if (!b) return;
    const row = b.closest(".row"), next = row.nextElementSibling || row.previousElementSibling;
    if (S.kalku && S.kalku.key === "r:" + row.dataset.id) S.kalku = null;
    row.remove();
    if (!$("#rows").children.length) tambahBaris();
    $(".r-nama", next || $("#rows").lastElementChild).focus();
    updForm();
  });
  $("#btn-tambah-tf").addEventListener("click", () => {
    if ($("#tf-rows").children.length < MAKS_REKENING) $(".t-nama", tambahRekening()).focus();
  });
  $("#tf-rows").addEventListener("click", (e) => {
    const b = e.target.closest(".r-hapus"); if (!b) return;
    const row = b.closest(".tf-row"), next = row.nextElementSibling || row.previousElementSibling;
    row.remove();
    if (!$("#tf-rows").children.length) tambahRekening();
    updTf();
    $(".t-nama", next || $("#tf-rows").lastElementChild).focus();
  });
}

/* ---------- nyambung ke penyimpanan ---------- */
function langganan() {
  if (S.unsub) S.unsub();
  S.unsub = S.store.subscribe((list) => {
    S.docs = list.map((d) => ({ id: d.id, data: d.data || {}, sig: JSON.stringify(d.data || {}) }));
    S.loaded = true;
    if (S.galat) { S.galat = ""; setStatus("ok", ""); setNotice(); }
    if (S.editing && !cariBaris(S.editing.id, S.editing.lineId)) S.editing = null;
    if (S.bayar && !cariBaris(S.bayar.id, S.bayar.lineId)) S.bayar = null;
    if (S.join && !cariDoc(S.join.id)) S.join = null;
    renderSemua();
    // Dibuka dari link catatan: langsung gulir & sorot catatannya (sekali aja)
    if (S.bukaCatatan) { const id = S.bukaCatatan; S.bukaCatatan = ""; if (cariDoc(id)) lihatCatatan(id, true); }
  }, (err) => {
    console.error("Nitip Yuk: gagal baca", err);
    S.galat = err && err.code === "permission-denied"
      ? "Firebase nolak akses nih. Cek rules Firestore-nya (ada di README)."
      : "Koneksinya lagi putus. Tunggu bentar atau coba refresh halamannya ya.";
    setStatus("error", "Gagal nyambung");
    setNotice(S.galat);
    renderSemua();
  });
  if (!S.store.foto) return;
  let awal = true;
  S.store.foto.subscribe((list) => {
    for (const f of list) {
      if (!awal && !S.fotoKenal.has(f.id)) S.fotoBaru.add(f.id);
      S.fotoKenal.add(f.id);
    }
    awal = false;
    S.foto = list;
    if (S.fotoBuka && !list.some((f) => f.id === S.fotoBuka)) { S.fotoBuka = null; $("#dlg-foto").close(); } // dicopot orang lain
    renderKalender();
    renderPapan();
  });
}
function siapkanHalaman() {
  pasangPola();
  $("#parade").replaceChildren(...["matcha", "boba", "kopi", "sosis", "gorengan", "mie"].map((k, i) => stiker(k, 0, [-8, 6, -4, 8, -6, 5][i])));
  $("#f-jenis").replaceChildren(h("option", { value: "" }, "Auto"), ...JAJAN.map((j) => h("option", { value: j.k }, j.label)));
  $("#f-waktu").replaceChildren(...WAKTU.map((w) => h("label", { class: "pil" },
    h("input", { type: "radio", name: "waktu", value: w.k }), h("span", null, w.label))));
  $("#f-warna").replaceChildren(...KERTAS.map((k) => h("label", { class: "sw", title: k.label },
    h("input", { type: "radio", name: "warna", value: k.k, "aria-label": k.label }), h("span", { style: `--c:${k.bg}` }))));
}
async function mulai() {
  if (!jagaTanda()) return;
  // Link langsung ke tanggal atau ke satu catatan: .../#2026-10-06 atau .../#2026-10-06/ID_CATATAN
  const bacaLink = () => {
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch { /* biarin */ }
    const m = /^(\d{4}-\d{2}-\d{2})(?:\/([\w-]+))?$/.exec(h);
    return m && parseTgl(m[1]) ? { tgl: m[1], id: m[2] || "" } : null;
  };
  const dariLink = bacaLink();
  if (dariLink) {
    const d = parseTgl(dariLink.tgl);
    S.tglPilih = dariLink.tgl; S.bulan = [d.getFullYear(), d.getMonth()]; S.bukaCatatan = dariLink.id;
  }
  window.addEventListener("hashchange", () => {
    const l = bacaLink();
    if (!l) return;
    if (l.id && cariDoc(l.id)) lihatCatatan(l.id);
    else if (l.tgl !== S.tglPilih) pilihTanggal(l.tgl, false);
  });
  siapkanHalaman();
  pasangEvent();
  renderSemua();
  S.store = await bukaStore();
  if (S.catatanStore) { setStatus("error", "Gagal nyambung ke Firebase"); setNotice(S.catatanStore); }
  langganan();
}
mulai();
