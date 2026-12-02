import { db } from "./firebase.js";

import {
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

export function inisialisasiLaporan() {
    console.log("Modul Laporan AAF Store siap.");

    const tanggalAwal = document.getElementById("tanggalAwalLabaRugi");
    const tanggalAkhir = document.getElementById("tanggalAkhirLabaRugi");

    const hariIni = new Date().toLocaleDateString("en-CA");
    const awalBulan = hariIni.slice(0, 8) + "01";
	
	document.getElementById("tanggalAwalPenjualan").value =
    awalBulan;

document.getElementById("tanggalAkhirPenjualan").value =
    hariIni;

    tanggalAwal.value = awalBulan;
    tanggalAkhir.value = hariIni;

    document.getElementById("tombolTampilkanLabaRugi")
        .addEventListener("click", tampilkanLaporanLabaRugi);
		
		document.getElementById("tombolCetakLabaRugi")
    .addEventListener("click", cetakLaporanLabaRugi);
	
	document.getElementById("tombolTampilkanLaporanPenjualan")
    .addEventListener("click", tampilkanLaporanPenjualan);

document.getElementById("tombolCetakLaporanPenjualan")
    .addEventListener("click", cetakLaporanPenjualan);
	
	document.getElementById("tombolTampilkanLaporanStok")
    .addEventListener("click", tampilkanLaporanStok);

document.getElementById("tombolCetakLaporanStok")
    .addEventListener("click", cetakLaporanStok);
}

async function tampilkanLaporanLabaRugi() {
    const tanggalAwal =
        document.getElementById("tanggalAwalLabaRugi").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirLabaRugi").value;

    const hasil = document.getElementById("hasilLabaRugi");

    if (!tanggalAwal || !tanggalAkhir || tanggalAwal > tanggalAkhir) {
        alert("Periksa kembali tanggal awal dan tanggal akhir.");
        return;
    }

    hasil.innerHTML = "<p>Menghitung laporan laba rugi...</p>";

    try {
        const [snapshotPenjualan, snapshotKeuangan] = await Promise.all([
            getDocs(collection(db, "penjualan")),
            getDocs(collection(db, "cash_movements"))
        ]);

        let omzet = 0;
let totalHpp = 0;
let biayaOperasional = 0;
let rincianBiaya = {};

        snapshotPenjualan.forEach(item => {
            const data = item.data();
            const tanggal = String(data.tanggalPenjualan || "").slice(0, 10);

            if (
                tanggal >= tanggalAwal &&
                tanggal <= tanggalAkhir &&
                data.status === "SELESAI"
            ) {
                omzet += Number(data.totalBayar || 0);
                totalHpp += Number(data.totalHpp || 0);
            }
        });

        snapshotKeuangan.forEach(item => {
            const data = item.data();
            const tanggal = String(data.tanggal || "").slice(0, 10);

            if (
                tanggal >= tanggalAwal &&
                tanggal <= tanggalAkhir &&
                data.kategori === "BIAYA_OPERASIONAL" &&
                data.tipe === "KELUAR"
            ) {
                const jumlahBiaya = Number(data.jumlah || 0);
const kategori = data.subKategori || "LAINNYA";

biayaOperasional += jumlahBiaya;

rincianBiaya[kategori] =
    (rincianBiaya[kategori] || 0) + jumlahBiaya;
            }
        });

        const labaKotor = omzet - totalHpp;
        const labaBersih = labaKotor - biayaOperasional;

        hasil.innerHTML = `
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Omzet Penjualan</span>
                    <strong>${formatRupiah(omzet)}</strong>
                </div>

                <div>
                    <span>Harga Pokok Penjualan (HPP)</span>
                    <strong>${formatRupiah(totalHpp)}</strong>
                </div>

                <div>
                    <span>Laba Kotor</span>
                    <strong>${formatRupiah(labaKotor)}</strong>
                </div>

                <div>
                    <span>Biaya Operasional</span>
                    <strong>${formatRupiah(biayaOperasional)}</strong>
                </div>

                <div class="hasil-laba-bersih">
                    <span>Laba Bersih</span>
                    <strong>${formatRupiah(labaBersih)}</strong>
                </div>
            </div>
			
			<div class="rincian-biaya-laporan">
    <h4>Rincian Biaya Operasional</h4>

    ${
        Object.keys(rincianBiaya).length > 0
            ? `
                <table>
                    <thead>
                        <tr>
                            <th>Kategori Biaya</th>
                            <th>Jumlah</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${Object.entries(rincianBiaya).map(([kategori, jumlah]) => `
                            <tr>
                                <td>${kategori.replaceAll("_", " ")}</td>
                                <td>${formatRupiah(jumlah)}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            `
            : "<p>Belum ada biaya operasional pada periode ini.</p>"
    }
</div>
			
        `;

    } catch (error) {
        console.error("Gagal menghitung laporan:", error);
        hasil.innerHTML = "<p>Gagal memuat laporan laba rugi.</p>";
    }
}

function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(angka) || 0);
}

async function tampilkanLaporanStok() {
    const hasil = document.getElementById("hasilLaporanStok");

    hasil.innerHTML = "<p>Memuat data stok barang...</p>";

    try {
        const [snapshotProduk, snapshotBatch] = await Promise.all([
            getDocs(collection(db, "produk")),
            getDocs(collection(db, "stok_batches"))
        ]);

        const daftarProduk = snapshotProduk.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        const daftarBatch = snapshotBatch.docs.map(item => item.data());

        if (daftarProduk.length === 0) {
            hasil.innerHTML = "<p>Belum ada data produk.</p>";
            return;
        }

        let totalJenis = daftarProduk.length;
        let totalStok = 0;
        let totalNilaiPersediaan = 0;
        let jumlahStokMenipis = 0;

        const baris = daftarProduk.map(produk => {
            const stok = Number(produk.stok || 0);
            const minimum = Number(produk.minimumStok || 0);

            const nilaiPersediaan = daftarBatch
                .filter(batch => batch.produkId === produk.id)
                .reduce((total, batch) => {
                    return total +
                        (Number(batch.sisaStok || 0) *
                         Number(batch.hargaBeli || 0));
                }, 0);

            totalStok += stok;
            totalNilaiPersediaan += nilaiPersediaan;

            const stokMenipis = stok <= minimum;

            if (stokMenipis) {
                jumlahStokMenipis++;
            }

            return `
                <tr>
                    <td>${amanLaporan(produk.nama || "-")}</td>
                    <td>${amanLaporan(produk.kategori || "-")}</td>
                    <td>${stok}</td>
                    <td>${minimum}</td>
                    <td>${formatRupiah(produk.hargaBeli || 0)}</td>
                    <td>${formatRupiah(produk.hargaJual || 0)}</td>
                    <td>${formatRupiah(nilaiPersediaan)}</td>
                    <td>
                        ${stokMenipis
                            ? '<span style="color:#dc2626;font-weight:bold">Stok Menipis</span>'
                            : '<span style="color:#15803d;font-weight:bold">Aman</span>'}
                    </td>
                </tr>
            `;
        }).join("");

        hasil.innerHTML = `
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Jumlah Jenis Barang</span>
                    <strong>${totalJenis}</strong>
                </div>
                <div>
                    <span>Total Stok</span>
                    <strong>${totalStok}</strong>
                </div>
                <div>
                    <span>Stok Menipis</span>
                    <strong>${jumlahStokMenipis}</strong>
                </div>
                <div>
                    <span>Nilai Persediaan</span>
                    <strong>${formatRupiah(totalNilaiPersediaan)}</strong>
                </div>
            </div>

            <div class="tabel-responsif">
                <table>
                    <thead>
                        <tr>
                            <th>Nama Barang</th>
                            <th>Kategori</th>
                            <th>Stok</th>
                            <th>Stok Minimum</th>
                            <th>Harga Beli</th>
                            <th>Harga Jual</th>
                            <th>Nilai Persediaan</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${baris}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        console.error("Gagal memuat laporan stok:", error);
        hasil.innerHTML = "<p>Gagal memuat laporan stok barang.</p>";
    }
}

async function tampilkanLaporanPenjualan() {
    const tanggalAwal =
        document.getElementById("tanggalAwalPenjualan").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirPenjualan").value;

    const hasil =
        document.getElementById("hasilLaporanPenjualan");

    if (
        !tanggalAwal ||
        !tanggalAkhir ||
        tanggalAwal > tanggalAkhir
    ) {
        alert("Periksa kembali tanggal laporan penjualan.");
        return;
    }

    hasil.innerHTML = "<p>Memuat laporan penjualan...</p>";

    try {
        const snapshot = await getDocs(
            collection(db, "penjualan")
        );

        let daftarPenjualan = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        daftarPenjualan = daftarPenjualan.filter(item => {
            const tanggal = String(
                item.tanggalPenjualan || ""
            ).slice(0, 10);

            return (
                tanggal >= tanggalAwal &&
                tanggal <= tanggalAkhir &&
                item.status === "SELESAI"
            );
        });

        daftarPenjualan.sort((a, b) =>
            String(b.tanggalPenjualan || "").localeCompare(
                String(a.tanggalPenjualan || "")
            )
        );

        if (daftarPenjualan.length === 0) {
            hasil.innerHTML =
                "<p>Tidak ada transaksi penjualan pada periode ini.</p>";
            return;
        }

        let totalOmzet = 0;
        let totalHpp = 0;
        let totalLaba = 0;

        const baris = daftarPenjualan.map(item => {
            const omzet = Number(item.totalBayar || 0);
            const hpp = Number(item.totalHpp || 0);
            const laba = omzet - hpp;

            totalOmzet += omzet;
            totalHpp += hpp;
            totalLaba += laba;

            return `
                <tr>
                    <td>${item.tanggalPenjualan || "-"}</td>
                    <td>${amanLaporan(item.nomorTransaksi || item.id)}</td>
                    <td>${amanLaporan(item.metodePembayaran || "-")}</td>
                    <td>${formatRupiah(omzet)}</td>
                    <td>${formatRupiah(hpp)}</td>
                    <td>${formatRupiah(laba)}</td>
                </tr>
            `;
        }).join("");

        hasil.innerHTML = `
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Jumlah Transaksi</span>
                    <strong>${daftarPenjualan.length}</strong>
                </div>
                <div>
                    <span>Total Omzet</span>
                    <strong>${formatRupiah(totalOmzet)}</strong>
                </div>
                <div>
                    <span>Total HPP</span>
                    <strong>${formatRupiah(totalHpp)}</strong>
                </div>
                <div>
                    <span>Total Laba Kotor</span>
                    <strong>${formatRupiah(totalLaba)}</strong>
                </div>
            </div>

            <div class="tabel-responsif">
                <table>
                    <thead>
                        <tr>
                            <th>Tanggal</th>
                            <th>Nomor Transaksi</th>
                            <th>Pembayaran</th>
                            <th>Omzet</th>
                            <th>HPP</th>
                            <th>Laba Kotor</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${baris}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        console.error("Gagal memuat laporan penjualan:", error);
        hasil.innerHTML = "<p>Gagal memuat laporan penjualan.</p>";
    }
}

function amanLaporan(teks) {
    return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[karakter]);
}

function cetakLaporanLabaRugi() {
    const hasil = document.getElementById("hasilLabaRugi");

    if (
        !hasil.innerHTML.trim() ||
        hasil.innerHTML.includes("Pilih periode")
    ) {
        alert("Tampilkan laporan terlebih dahulu.");
        return;
    }

    const tanggalAwal =
        document.getElementById("tanggalAwalLabaRugi").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirLabaRugi").value;

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up browser untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Laporan Laba Rugi AAF Store</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 25px;
                    color: #222;
                }

                h2, h3 {
                    text-align: center;
                    color: #176b45;
                }

                .periode {
                    text-align: center;
                    margin-bottom: 25px;
                }

                .ringkasan-laba-rugi {
                    display: block;
                }

                .ringkasan-laba-rugi > div {
                    display: flex;
                    justify-content: space-between;
                    padding: 12px;
                    border-bottom: 1px solid #ddd;
                }

                .ringkasan-laba-rugi .hasil-laba-bersih {
                    font-weight: bold;
                    background: #e8f5ee;
                }

                .rincian-biaya-laporan {
                    margin-top: 25px;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                }

                th, td {
                    border: 1px solid #ddd;
                    padding: 10px;
                    text-align: left;
                }

                th {
                    background: #176b45;
                    color: white;
                }

                @media print {
                    body {
                        padding: 0;
                    }
                }
            </style>
        </head>
        <body>
            <h2>AAF STORE</h2>
            <h3>LAPORAN LABA RUGI</h3>

            <div class="periode">
                Periode: ${tanggalAwal} sampai ${tanggalAkhir}
            </div>

            ${hasil.innerHTML}
        </body>
        </html>
    `);

    jendelaCetak.document.close();

    jendelaCetak.onload = function () {
        jendelaCetak.print();
    };
}

function cetakLaporanStok() {
    const hasil = document.getElementById("hasilLaporanStok");

    if (
        !hasil ||
        !hasil.querySelector("table")
    ) {
        alert("Tampilkan laporan stok terlebih dahulu.");
        return;
    }

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Laporan Stok AAF Store</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 20px;
                    color: #222;
                }

                h2 {
                    text-align: center;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                    font-size: 11px;
                }

                th, td {
                    border: 1px solid #333;
                    padding: 7px;
                    text-align: left;
                }

                th {
                    background: #eee;
                }

                @media print {
                    body {
                        padding: 0;
                    }
                }
            </style>
        </head>
        <body>
            <h2>LAPORAN STOK BARANG AAF STORE</h2>
            <p>Tanggal cetak: ${new Date().toLocaleDateString("id-ID")}</p>
            ${hasil.innerHTML}
        </body>
        </html>
    `);

    jendelaCetak.document.close();
    jendelaCetak.focus();
    jendelaCetak.print();
}

function cetakLaporanPenjualan() {
    const hasil = document.getElementById(
        "hasilLaporanPenjualan"
    );

    if (!hasil || !hasil.innerHTML.trim()) {
        alert("Tampilkan laporan penjualan terlebih dahulu.");
        return;
    }

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Laporan Penjualan AAF Store</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 20px;
                }

                h2 {
                    text-align: center;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 20px;
                }

                th, td {
                    border: 1px solid #333;
                    padding: 8px;
                    text-align: left;
                }

                th {
                    background: #eee;
                }
            </style>
        </head>
        <body>
            <h2>LAPORAN PENJUALAN AAF STORE</h2>
            <p>
                Periode:
                ${document.getElementById("tanggalAwalPenjualan").value}
                s.d.
                ${document.getElementById("tanggalAkhirPenjualan").value}
            </p>

            ${hasil.innerHTML}
        </body>
        </html>
    `);

    jendelaCetak.document.close();
    jendelaCetak.focus();
    jendelaCetak.print();
}