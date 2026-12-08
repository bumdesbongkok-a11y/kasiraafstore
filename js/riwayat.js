
import { db } from "./firebase.js";

import {
    collection,
    onSnapshot,
    query,
    orderBy,
    getDocs,
    where,
    doc,
    runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";


let daftarTransaksi = [];

export function inisialisasiRiwayat() {
    const areaRiwayat = document.getElementById("daftarRiwayatTransaksi");
    const inputCari = document.getElementById("cariRiwayatTransaksi");

    if (!areaRiwayat || !inputCari) return;

    inputCari.addEventListener("input", tampilkanRiwayat);
	
	document.getElementById("tombolFilterRiwayat")
    .addEventListener("click", tampilkanRiwayat);

document.getElementById("tombolResetRiwayat")
    .addEventListener("click", () => {
        document.getElementById("tanggalAwalRiwayat").value = "";
        document.getElementById("tanggalAkhirRiwayat").value = "";
        tampilkanRiwayat();
    });
	
	areaRiwayat.addEventListener("click", (event) => {
    const tombol = event.target.closest(".tombol-detail-riwayat");

    if (!tombol) return;

    tampilkanDetailTransaksi(tombol.dataset.id);
});

    const q = query(
        collection(db, "penjualan"),
        orderBy("tanggalPenjualan", "desc")
    );

    onSnapshot(q, (snapshot) => {
        daftarTransaksi = snapshot.docs.map(dokumen => ({
            id: dokumen.id,
            ...dokumen.data()
        }));

        tampilkanRiwayat();
    }, (error) => {
        console.error("Gagal memuat riwayat transaksi:", error);
        areaRiwayat.innerHTML = "<p>Gagal memuat riwayat transaksi.</p>";
    });
}


function tampilkanRiwayat() {
    const area = document.getElementById("daftarRiwayatTransaksi");

    const kataKunci = document.getElementById("cariRiwayatTransaksi")
        .value.trim().toLowerCase();

    const tanggalAwal = document.getElementById("tanggalAwalRiwayat").value;
    const tanggalAkhir = document.getElementById("tanggalAkhirRiwayat").value;

    if (tanggalAwal && tanggalAkhir && tanggalAwal > tanggalAkhir) {
        area.innerHTML = "<p>Tanggal awal tidak boleh melewati tanggal akhir.</p>";
        return;
    }

    const hasil = daftarTransaksi.filter(item => {
        const nomor = String(item.nomorTransaksi || item.id).toLowerCase();
        const tanggal = String(item.tanggalPenjualan || "");

        const cocokNomor = nomor.includes(kataKunci);
        const cocokTanggalAwal = !tanggalAwal || tanggal >= tanggalAwal;
        const cocokTanggalAkhir = !tanggalAkhir || tanggal <= tanggalAkhir;

        return cocokNomor && cocokTanggalAwal && cocokTanggalAkhir;
    });
	
	
    // Hanya transaksi selesai yang dihitung dalam ringkasan
const hasilSelesai = hasil.filter(
    item => item.status === "SELESAI"
);

const jumlahTransaksi = hasilSelesai.length;

const totalOmzet = hasilSelesai.reduce(
    (total, item) => total + Number(item.totalBayar || 0), 0
);

const totalDiskon = hasilSelesai.reduce(
    (total, item) => total + Number(item.diskon || 0), 0
);

const totalLabaKotor = hasilSelesai.reduce(
    (total, item) => total + Number(item.labaKotor || 0), 0
);

    document.getElementById("jumlahTransaksiRiwayat").textContent =
        jumlahTransaksi;

    document.getElementById("omzetRiwayat").textContent =
        formatRupiahRiwayat(totalOmzet);

    document.getElementById("diskonRiwayat").textContent =
        formatRupiahRiwayat(totalDiskon);

    document.getElementById("labaKotorRiwayat").textContent =
        formatRupiahRiwayat(totalLabaKotor);


    if (hasil.length === 0) {
        area.innerHTML = "<p>Belum ada transaksi yang ditemukan.</p>";
        return;
    }

    area.innerHTML = `
        <div class="tabel-riwayat">
            <table>
                <thead>
                    <tr>
                        <th>Nomor Transaksi</th>
                        <th>Tanggal</th>
                        <th>Total</th>
                        <th>Pembayaran</th>
                        <th>Status</th>
                        <th>Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    ${hasil.map(item => `
                        <tr>
                            <td>${amanRiwayat(item.nomorTransaksi || item.id)}</td>
                            <td>${amanRiwayat(item.tanggalPenjualan || "-")}</td>
                            <td>${formatRupiahRiwayat(item.totalBayar || 0)}</td>
                            <td>${amanRiwayat(item.metodePembayaran || "-")}</td>
                            <td>
    <strong style="color:${item.status === "DIBATALKAN" ? "#dc2626" : "#15803d"}">
        ${amanRiwayat(item.status || "-")}
    </strong>
</td>
                            <td>
                                <button type="button"
                                    class="tombol-detail-riwayat"
                                    data-id="${amanRiwayat(item.id)}">
                                    Detail
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}


function formatRupiahRiwayat(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(angka);
}

async function batalkanTransaksi(id) {
    const konfirmasi = confirm(
        "Apakah Anda yakin ingin membatalkan transaksi ini? Stok barang akan dikembalikan."
    );

    if (!konfirmasi) return;
	
	    try {
        const q = query(
            collection(db, "penjualan_detail"),
            where("penjualanId", "==", id)
        );

        const snapshotDetail = await getDocs(q);

        if (snapshotDetail.empty) {
            alert("Detail transaksi tidak ditemukan. Pembatalan dibatalkan.");
            return;
        }

        const daftarDetail = snapshotDetail.docs.map(dokumen => ({
            id: dokumen.id,
            ...dokumen.data()
        }));
		
		        const penjualanRef = doc(db, "penjualan", id);
				const pergerakanKasRef = doc(collection(db, "cash_movements"));
				
				const qPergerakan = query(
    collection(db, "cash_movements"),
    where("penjualanId", "==", id),
    where("kategori", "==", "PENJUALAN")
);

const snapshotPergerakan = await getDocs(qPergerakan);

        await runTransaction(db, async (transaksi) => {
            // Periksa status transaksi
            const penjualanSnap = await transaksi.get(penjualanRef);

if (!penjualanSnap.exists()) {
    throw new Error("Transaksi tidak ditemukan.");
}

const dataPenjualan = penjualanSnap.data();
			

            

            if (dataPenjualan.status !== "SELESAI") {
    throw new Error("Transaksi sudah dibatalkan atau tidak berstatus SELESAI.");
}

            const produkRefs = new Map();
            const batchRefs = new Map();

            // Siapkan referensi produk dan batch FIFO
            for (const item of daftarDetail) {
                if (!item.produkId || !Array.isArray(item.alokasiFIFO)) {
                    throw new Error("Data FIFO tidak lengkap. Stok tidak dapat dikembalikan.");
                }

                produkRefs.set(
                    item.produkId,
                    doc(db, "produk", item.produkId)
                );

                for (const alokasi of item.alokasiFIFO) {
                    if (!alokasi.batchId || !Number.isFinite(Number(alokasi.jumlah))) {
                        throw new Error("Data alokasi FIFO tidak valid.");
                    }

                    batchRefs.set(
                        alokasi.batchId,
                        doc(db, "stok_batches", alokasi.batchId)
                    );
                }
            }

            // Baca seluruh dokumen sebelum melakukan perubahan
            const produkSnapshots = new Map();
            const batchSnapshots = new Map();

            for (const [produkId, ref] of produkRefs) {
                produkSnapshots.set(produkId, await transaksi.get(ref));
            }

            for (const [batchId, ref] of batchRefs) {
                batchSnapshots.set(batchId, await transaksi.get(ref));
            }

            // Pastikan seluruh data masih tersedia
            for (const snap of produkSnapshots.values()) {
                if (!snap.exists()) {
                    throw new Error("Data produk tidak ditemukan. Pembatalan dihentikan.");
                }
            }

            for (const snap of batchSnapshots.values()) {
                if (!snap.exists()) {
                    throw new Error("Batch FIFO tidak ditemukan. Pembatalan dihentikan.");
                }
            }

            // Hitung pengembalian stok produk
            const tambahanStokProduk = new Map();

            for (const item of daftarDetail) {
                const jumlah = Number(item.jumlah);

                if (!Number.isFinite(jumlah) || jumlah <= 0) {
                    throw new Error("Jumlah barang tidak valid.");
                }

                tambahanStokProduk.set(
                    item.produkId,
                    (tambahanStokProduk.get(item.produkId) || 0) + jumlah
                );
            }

            // Kembalikan stok produk
            for (const [produkId, jumlah] of tambahanStokProduk) {
                const stokSekarang = Number(
                    produkSnapshots.get(produkId).data().stok || 0
                );

                transaksi.update(produkRefs.get(produkId), {
                    stok: stokSekarang + jumlah
                });
            }

            // Hitung total pengembalian untuk setiap batch FIFO
const tambahanStokBatch = new Map();

for (const item of daftarDetail) {
    for (const alokasi of item.alokasiFIFO) {
        const batchId = alokasi.batchId;
        const jumlah = Number(alokasi.jumlah);

        if (!Number.isFinite(jumlah) || jumlah <= 0) {
            throw new Error("Jumlah pengembalian FIFO tidak valid.");
        }

        tambahanStokBatch.set(
            batchId,
            (tambahanStokBatch.get(batchId) || 0) + jumlah
        );

        // Catat pergerakan stok pembatalan
        const pergerakanRef = doc(collection(db, "stock_movements"));

        transaksi.set(pergerakanRef, {
            produkId: item.produkId,
            namaProduk: item.namaProduk,
            jenis: "PEMBATALAN_PENJUALAN",
            jumlah: jumlah,
            batchId: batchId,
            penjualanId: id,
            tanggal: new Date().toISOString().slice(0, 10),
            dibuatPada: new Date()
        });
    }
}

// Kembalikan stok setiap batch berdasarkan total alokasinya
for (const [batchId, jumlah] of tambahanStokBatch) {
    const sisaStok = Number(
        batchSnapshots.get(batchId).data().sisaStok || 0
    );

    transaksi.update(batchRefs.get(batchId), {
        sisaStok: sisaStok + jumlah
    });
}
if (!snapshotPergerakan.empty) {
    transaksi.set(pergerakanKasRef, {
        tipe: "KELUAR",
        akun: dataPenjualan.metodePembayaran === "TUNAI"
            ? "KAS"
            : "BANK",
        kategori: "PEMBATALAN_PENJUALAN",
        jumlah: Number(dataPenjualan.totalBayar || 0),
        tanggal: new Date().toISOString().slice(0, 10),
        keterangan: `Pembatalan penjualan ${id}`,
        penjualanId: id,
        metodePembayaran: dataPenjualan.metodePembayaran || "",
        dibuatPada: new Date().toISOString()
    });
}
            // Tandai transaksi sebagai dibatalkan
            transaksi.update(penjualanRef, {
                status: "DIBATALKAN",
                dibatalkanPada: new Date()
            });
        });
		
		        alert("Transaksi berhasil dibatalkan. Stok telah dikembalikan.");

        document.getElementById("detailRiwayatTransaksi").style.display = "none";

    } catch (error) {
        console.error("Gagal membatalkan transaksi:", error);
        alert("Terjadi kesalahan saat memproses pembatalan transaksi.");
    }

}

function amanRiwayat(teks) {
    return String(teks).replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[karakter]);
}


async function tampilkanDetailTransaksi(id) {
    const areaDetail = document.getElementById("detailRiwayatTransaksi");
    const transaksi = daftarTransaksi.find(item => item.id === id);

    if (!transaksi) return;

    areaDetail.style.display = "block";
    areaDetail.innerHTML = "<p>Memuat detail transaksi...</p>";

    try {
        const q = query(
            collection(db, "penjualan_detail"),
            where("penjualanId", "==", id)
        );

        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            areaDetail.innerHTML = "<p>Detail barang tidak ditemukan.</p>";
            return;
        }

        const daftarBarang = snapshot.docs.map(dokumen => dokumen.data());

        areaDetail.innerHTML = `
            <h3>Detail Transaksi</h3>

<button type="button" id="tombolCetakUlang">
    Cetak Ulang Struk
</button>

<button type="button" id="tombolTutupDetail">
    Tutup Detail
</button>

${transaksi.status !== "DIBATALKAN" ? `
    <button type="button" id="tombolBatalkanTransaksi">
        Batalkan Transaksi
    </button>
` : `
    <p><strong>TRANSAKSI DIBATALKAN</strong></p>
`}
            <p>Nomor: ${amanRiwayat(transaksi.nomorTransaksi || transaksi.id)}</p>
            <p>Tanggal: ${amanRiwayat(transaksi.tanggalPenjualan || "-")}</p>

            <h4>Daftar Barang</h4>
            <table>
                <thead>
                    <tr>
                        <th>Barang</th>
                        <th>Jumlah</th>
                        <th>Harga</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${daftarBarang.map(item => `
                        <tr>
                            <td>${amanRiwayat(item.namaProduk || "-")}</td>
                            <td>${item.jumlah} ${amanRiwayat(item.satuan || "")}</td>
                            <td>${formatRupiahRiwayat(item.hargaJual || 0)}</td>
                            <td>${formatRupiahRiwayat(item.total || 0)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>

            
<h4>Ringkasan Pembayaran</h4>

<p>Subtotal: ${formatRupiahRiwayat(transaksi.subtotal || 0)}</p>
<p>Diskon: ${formatRupiahRiwayat(transaksi.diskon || 0)}</p>
<p><strong>Total Bayar: ${formatRupiahRiwayat(transaksi.totalBayar || 0)}</strong></p>

<p>Metode Pembayaran: ${amanRiwayat(transaksi.metodePembayaran || "-")}</p>
<p>Uang Diterima: ${formatRupiahRiwayat(transaksi.uangDiterima || 0)}</p>
<p>Kembalian: ${formatRupiahRiwayat(transaksi.kembalian || 0)}</p>

<hr>

<p>HPP: ${formatRupiahRiwayat(transaksi.totalHpp || 0)}</p>
<p><strong>Laba Kotor: ${formatRupiahRiwayat(transaksi.labaKotor || 0)}</strong></p>

        `;
		        document.getElementById("tombolTutupDetail")
            .addEventListener("click", () => {
                areaDetail.style.display = "none";
            });
			
			document.getElementById("tombolCetakUlang")
    .addEventListener("click", () => {
        cetakUlangStruk(transaksi, daftarBarang);
    });
	
	const tombolBatal = document.getElementById("tombolBatalkanTransaksi");

if (tombolBatal) {
    tombolBatal.addEventListener("click", () => {
        batalkanTransaksi(id);
    });
}
	
    } catch (error) {
        console.error("Gagal memuat detail transaksi:", error);
        areaDetail.innerHTML = "<p>Gagal memuat detail transaksi.</p>";
    }
}


function cetakUlangStruk(transaksi, daftarBarang) {
    const jendelaCetak = window.open("", "_blank", "width=400,height=600");

    if (!jendelaCetak) {
        alert("Izinkan pop-up di browser untuk mencetak struk.");
        return;
    }

    const barisBarang = daftarBarang.map(item => `
        <tr>
            <td>${amanRiwayat(item.namaProduk || "-")}</td>
            <td>${item.jumlah} ${amanRiwayat(item.satuan || "")}</td>
            <td>${formatRupiahRiwayat(item.total || 0)}</td>
        </tr>
    `).join("");

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html lang="id">
        <head>
            <meta charset="UTF-8">
            <title>Struk AAF STORE</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    max-width: 350px;
                    margin: 20px auto;
                    padding: 10px;
                    color: #111;
                    font-size: 12px;
                }
                h2, p.tengah {
                    text-align: center;
                }
                h2 {
                    margin-bottom: 5px;
                }
                hr {
                    border: none;
                    border-top: 1px dashed #555;
                    margin: 12px 0;
                }
                table {
                    width: 100%;
                    border-collapse: collapse;
                }
                th, td {
                    text-align: left;
                    padding: 6px 2px;
                    border-bottom: 1px dashed #ddd;
                }
                .total {
                    font-weight: bold;
                    font-size: 15px;
                }
                @media print {
                    button { display: none; }
                    body { margin: 0 auto; }
                }
            </style>
        </head>
        <body>
            <h2>AAF STORE</h2>
            <p class="tengah">Cetak Ulang Struk</p>
            <hr>

            <p>Nomor: ${amanRiwayat(transaksi.nomorTransaksi || transaksi.id)}</p>
            <p>Tanggal: ${amanRiwayat(transaksi.tanggalPenjualan || "-")}</p>

            <hr>

            <table>
                <thead>
                    <tr>
                        <th>Barang</th>
                        <th>Jumlah</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>${barisBarang}</tbody>
            </table>

            <hr>

            <p>Subtotal: ${formatRupiahRiwayat(transaksi.subtotal || 0)}</p>
            <p>Diskon: ${formatRupiahRiwayat(transaksi.diskon || 0)}</p>
            <p class="total">Total: ${formatRupiahRiwayat(transaksi.totalBayar || 0)}</p>

            <p>Pembayaran: ${amanRiwayat(transaksi.metodePembayaran || "-")}</p>
            <p>Uang diterima: ${formatRupiahRiwayat(transaksi.uangDiterima || 0)}</p>
            <p>Kembalian: ${formatRupiahRiwayat(transaksi.kembalian || 0)}</p>

            <hr>
            <p class="tengah">Terima kasih telah berbelanja.</p>

            <button onclick="window.print()">Cetak Struk</button>
        </body>
        </html>
    `);

    jendelaCetak.document.close();
}

