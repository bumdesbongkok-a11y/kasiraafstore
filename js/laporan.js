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
	document.getElementById("tanggalAwalPembelian").value = awalBulan;
document.getElementById("tanggalAkhirPembelian").value = hariIni;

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
	
	document.getElementById("tombolTampilkanArusKas")
    .addEventListener("click", tampilkanLaporanArusKas);

document.getElementById("tombolCetakArusKas")
    .addEventListener("click", cetakLaporanArusKas);
	
	document.getElementById("tombolTampilkanLaporanUtang")
    .addEventListener("click", tampilkanLaporanUtang);

document.getElementById("tombolCetakLaporanUtang")
    .addEventListener("click", cetakLaporanUtang);
	
	document.getElementById("tombolTampilkanLaporanPembelian")
    .addEventListener("click", tampilkanLaporanPembelian);

document.getElementById("tombolCetakLaporanPembelian")
    .addEventListener("click", cetakLaporanPembelian);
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

async function tampilkanLaporanPembelian() {
    const tanggalAwal =
        document.getElementById("tanggalAwalPembelian").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirPembelian").value;

    const hasil =
        document.getElementById("hasilLaporanPembelian");

    if (
        !tanggalAwal ||
        !tanggalAkhir ||
        tanggalAwal > tanggalAkhir
    ) {
        alert("Periksa kembali tanggal laporan pembelian.");
        return;
    }

    hasil.innerHTML = "<p>Memuat laporan pembelian...</p>";

    try {
        const snapshot = await getDocs(
    collection(db, "pembelian")
);

const snapshotRetur = await getDocs(
    collection(db, "retur_pembelian")
);

let daftarRetur = snapshotRetur.docs.map(item => ({
    id: item.id,
    ...item.data()
}));

daftarRetur = daftarRetur.filter(item => {
    const tanggal = String(item.tanggalRetur || "").slice(0, 10);

    return tanggal >= tanggalAwal &&
           tanggal <= tanggalAkhir;
});

        let daftarPembelian = snapshot.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        daftarPembelian = daftarPembelian.filter(item => {
            const tanggal = String(item.tanggal || "").slice(0, 10);

            return tanggal >= tanggalAwal &&
                   tanggal <= tanggalAkhir;
        });

        daftarPembelian.sort((a, b) =>
            String(b.tanggal || "").localeCompare(
                String(a.tanggal || "")
            )
        );

        let totalPembelian = 0;
        let totalJumlahBarang = 0;
        let totalTunai = 0;
        let totalTempo = 0;
		let totalRetur = 0;
		let totalJumlahRetur = 0;
		let totalPotongan = 0;
let totalPembayaranBersih = 0;

daftarRetur.forEach(item => {
    totalRetur += Number(item.totalRetur || 0);
    totalJumlahRetur += Number(item.jumlah || 0);
});


        const baris = daftarPembelian.map(item => {
            const total = Number(item.total || 0);
            const jumlah = Number(item.jumlah || 0);
            const metode = String(
                item.metodePembayaran || "-"
            ).toUpperCase();
			const potongan = Number(item.totalPotonganDigunakan || 0);
const pembayaranBersih = Number(
    item.nilaiPembayaranBersih !== undefined
        ? item.nilaiPembayaranBersih
        : total
);

            totalPembelian += total;
            totalJumlahBarang += jumlah;
			totalPotongan += potongan;
totalPembayaranBersih += pembayaranBersih;

            if (metode === "TUNAI") {
    totalTunai += pembayaranBersih;
} else if (metode === "TEMPO") {
    totalTempo += pembayaranBersih;
}

            return `
                <tr>
                    <td>${amanLaporan(item.tanggal || "-")}</td>
                    <td>${amanLaporan(item.namaProduk || "-")}</td>
                    <td>${amanLaporan(item.pemasok || "-")}</td>
                    <td>${jumlah}</td>
                    <td>${formatRupiah(item.hargaBeli || 0)}</td>
<td>${formatRupiah(total)}</td>
<td>${formatRupiah(potongan)}</td>
<td>${formatRupiah(pembayaranBersih)}</td>
<td>${amanLaporan(metode)}</td>
                </tr>
            `;
        }).join("");
		const totalPembelianBersih = totalPembelian - totalRetur;
		const barisRetur = daftarRetur.map(item => `
    <tr>
        <td>${amanLaporan(item.tanggalRetur || "-")}</td>
        <td>${amanLaporan(item.namaProduk || "-")}</td>
        <td>${amanLaporan(item.pemasok || "-")}</td>
        <td>${Number(item.jumlah || 0)}</td>
        <td>${formatRupiah(item.hargaBeli || 0)}</td>
        <td>${formatRupiah(item.totalRetur || 0)}</td>
        <td>${amanLaporan(item.alasan || "-")}</td>
    </tr>
`).join("");

        hasil.innerHTML = `
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Jumlah Transaksi</span>
                    <strong>${daftarPembelian.length}</strong>
                </div>
                <div>
                    <span>Total Barang Dibeli</span>
                    <strong>${totalJumlahBarang}</strong>
                </div>
                <div>
                    <span>Total Pembelian Tunai</span>
                    <strong>${formatRupiah(totalTunai)}</strong>
                </div>
                <div>
                    <span>Total Pembelian Tempo</span>
                    <strong>${formatRupiah(totalTempo)}</strong>
                </div>
            </div>

            <h4>Ringkasan Pembelian</h4>
<div class="ringkasan-laba-rugi">
    <div>
        <span>Total Nilai Pembelian</span>
        <strong>${formatRupiah(totalPembelian)}</strong>
    </div>
    <div>
        <span>Total Potongan Pemasok</span>
        <strong>${formatRupiah(totalPotongan)}</strong>
    </div>
    <div>
        <span>Total Pembayaran Bersih</span>
        <strong>${formatRupiah(totalPembayaranBersih)}</strong>
    </div>
</div>
			
			<h4>Ringkasan Retur Pembelian</h4>

<div class="ringkasan-laba-rugi">
    <div>
        <span>Jumlah Barang Diretur</span>
        <strong>${totalJumlahRetur}</strong>
    </div>
    <div>
        <span>Total Nilai Retur</span>
        <strong>${formatRupiah(totalRetur)}</strong>
    </div>
    <div>
        <span>Total Pembelian Bersih</span>
        <strong>${formatRupiah(totalPembelianBersih)}</strong>
    </div>
</div>

            <h4>Rincian Pembelian Barang</h4>

            <div class="tabel-responsif">
                <table>
                    <thead>
                        <tr>
                            <th>Tanggal</th>
                            <th>Nama Barang</th>
                            <th>Pemasok</th>
                            <th>Jumlah</th>
                            <th>Harga Beli</th>
<th>Total Pembelian</th>
<th>Potongan</th>
<th>Pembayaran Bersih</th>
<th>Metode</th>
                        </tr>
                    </thead>
                   <tbody>
    ${baris || `
        <tr>
            <td colspan="9">
    Tidak ada pembelian pada periode ini.
</td>
        </tr>
    `}
</tbody>
</table>
</div>

<h4>Rincian Retur Pembelian</h4>

<div class="tabel-responsif">
    <table>
        <thead>
            <tr>
                <th>Tanggal Retur</th>
                <th>Nama Barang</th>
                <th>Pemasok</th>
                <th>Jumlah</th>
                <th>Harga Beli</th>
                <th>Total Retur</th>
                <th>Alasan</th>
            </tr>
        </thead>
        <tbody>
            ${barisRetur || `
                <tr>
                    <td colspan="7">
                        Tidak ada retur pembelian pada periode ini.
                    </td>
                </tr>
            `}
        </tbody>
    </table>
</div>
`;

    } catch (error) {
        console.error("Gagal memuat laporan pembelian:", error);
        hasil.innerHTML = "<p>Gagal memuat laporan pembelian.</p>";
    }
}

async function tampilkanLaporanUtang() {
    const hasil = document.getElementById("hasilLaporanUtang");

    hasil.innerHTML = "<p>Memuat laporan utang pemasok...</p>";

    try {
        const [snapshotUtang, snapshotPelunasan] = await Promise.all([
            getDocs(collection(db, "utang")),
            getDocs(collection(db, "pelunasan_utang"))
        ]);

        const daftarUtang = snapshotUtang.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        const daftarPelunasan = snapshotPelunasan.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        const totalUtang = daftarUtang.reduce(
            (total, item) => total + Number(item.totalUtang || 0),
            0
        );

        const sisaUtang = daftarUtang.reduce(
            (total, item) => total + Number(item.sisaUtang || 0),
            0
        );

        const totalTerbayar = daftarPelunasan.reduce(
    (total, item) => total + Number(item.jumlah || 0),
    0
);

        const jumlahBelumLunas = daftarUtang.filter(
            item => Number(item.sisaUtang || 0) > 0
        ).length;

        const jumlahLunas = daftarUtang.filter(
            item => Number(item.sisaUtang || 0) <= 0
        ).length;

        daftarUtang.sort((a, b) =>
            String(a.jatuhTempo || "").localeCompare(
                String(b.jatuhTempo || "")
            )
        );

        const barisUtang = daftarUtang.map(item => {
            const sisa = Number(item.sisaUtang || 0);

            return `
                <tr>
                    <td>${amanLaporan(item.pemasok || "-")}</td>
                    <td>${amanLaporan(item.tanggal || "-")}</td>
                    <td>${amanLaporan(item.jatuhTempo || "-")}</td>
                    <td>${formatRupiah(item.totalUtang || 0)}</td>
                    <td>${formatRupiah(sisa)}</td>
                    <td>
                        ${sisa > 0
                            ? '<span style="color:#dc2626;font-weight:bold">BELUM LUNAS</span>'
                            : '<span style="color:#15803d;font-weight:bold">LUNAS</span>'}
                    </td>
                </tr>
            `;
        }).join("");

        daftarPelunasan.sort((a, b) =>
            String(b.tanggal || "").localeCompare(
                String(a.tanggal || "")
            )
        );

        const barisPelunasan = daftarPelunasan.map(item => `
            <tr>
                <td>${amanLaporan(item.tanggal || "-")}</td>
                <td>${amanLaporan(item.pemasok || "-")}</td>
                <td>${formatRupiah(item.jumlah || 0)}</td>
                <td>${amanLaporan(item.metodePembayaran || "-")}</td>
            </tr>
        `).join("");

        hasil.innerHTML = `
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Total Utang</span>
                    <strong>${formatRupiah(totalUtang)}</strong>
                </div>
                <div>
                    <span>Total Terbayar</span>
                    <strong>${formatRupiah(totalTerbayar)}</strong>
                </div>
                <div>
                    <span>Sisa Utang</span>
                    <strong>${formatRupiah(sisaUtang)}</strong>
                </div>
                <div>
                    <span>Utang Belum Lunas</span>
                    <strong>${jumlahBelumLunas}</strong>
                </div>
            </div>

            <h4>Daftar Utang Pemasok</h4>

            <div class="tabel-responsif">
                <table>
                    <thead>
                        <tr>
                            <th>Pemasok</th>
                            <th>Tanggal Pembelian</th>
                            <th>Jatuh Tempo</th>
                            <th>Total Utang</th>
                            <th>Sisa Utang</th>
                            <th>Status</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${barisUtang || `
                            <tr>
                                <td colspan="6">Belum ada data utang.</td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>

            <h4>Riwayat Pelunasan Utang</h4>

            <div class="tabel-responsif">
                <table>
                    <thead>
                        <tr>
                            <th>Tanggal</th>
                            <th>Pemasok</th>
                            <th>Jumlah Dibayar</th>
                            <th>Metode Pembayaran</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${barisPelunasan || `
                            <tr>
                                <td colspan="4">Belum ada riwayat pelunasan.</td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        console.error("Gagal memuat laporan utang:", error);
        hasil.innerHTML = "<p>Gagal memuat laporan utang pemasok.</p>";
    }
}

async function tampilkanLaporanArusKas() {
    const tanggalAwal =
        document.getElementById("tanggalAwalArusKas").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirArusKas").value;

    const hasil =
        document.getElementById("hasilLaporanArusKas");

    if (
        !tanggalAwal ||
        !tanggalAkhir ||
        tanggalAwal > tanggalAkhir
    ) {
        alert("Periksa kembali tanggal laporan arus kas.");
        return;
    }

    hasil.innerHTML = "<p>Memuat laporan arus kas...</p>";

    try {
        const [snapshotKas, snapshotPengaturan] = await Promise.all([
            getDocs(collection(db, "cash_movements")),
            getDocs(collection(db, "pengaturan_keuangan"))
        ]);

        const daftarPergerakan = snapshotKas.docs.map(item => ({
            id: item.id,
            ...item.data()
        }));

        const pengaturan = snapshotPengaturan.docs.find(
            item => item.id === "saldo_awal"
        );

        const saldoAwalKas = pengaturan
            ? Number(pengaturan.data().saldoAwalKas || 0)
            : 0;

        const saldoAwalBank = pengaturan
            ? Number(pengaturan.data().saldoAwalBank || 0)
            : 0;

        let saldoAwalPeriodeKas = saldoAwalKas;
        let saldoAwalPeriodeBank = saldoAwalBank;

        let kasMasuk = 0;
        let kasKeluar = 0;
        let bankMasuk = 0;
        let bankKeluar = 0;

        const daftarPeriode = daftarPergerakan.filter(item => {
            const tanggal = String(item.tanggal || "").slice(0, 10);

            return tanggal >= tanggalAwal &&
                   tanggal <= tanggalAkhir;
        });

        daftarPergerakan.forEach(item => {
            const tanggal = String(item.tanggal || "").slice(0, 10);
            const jumlah = Number(item.jumlah || 0);

            if (tanggal >= tanggalAwal) return;

            if (item.akun === "KAS") {
                saldoAwalPeriodeKas +=
                    item.tipe === "MASUK" ? jumlah : -jumlah;
            }

            if (item.akun === "BANK") {
                saldoAwalPeriodeBank +=
                    item.tipe === "MASUK" ? jumlah : -jumlah;
            }
        });

        daftarPeriode.forEach(item => {
            const jumlah = Number(item.jumlah || 0);

            if (item.akun === "KAS") {
                if (item.tipe === "MASUK") kasMasuk += jumlah;
                if (item.tipe === "KELUAR") kasKeluar += jumlah;
            }

            if (item.akun === "BANK") {
                if (item.tipe === "MASUK") bankMasuk += jumlah;
                if (item.tipe === "KELUAR") bankKeluar += jumlah;
            }
        });

        const saldoAkhirKas =
            saldoAwalPeriodeKas + kasMasuk - kasKeluar;

        const saldoAkhirBank =
            saldoAwalPeriodeBank + bankMasuk - bankKeluar;

        daftarPeriode.sort((a, b) =>
            String(a.tanggal || "").localeCompare(
                String(b.tanggal || "")
            )
        );

        const baris = daftarPeriode.map(item => `
            <tr>
                <td>${amanLaporan(item.tanggal || "-")}</td>
                <td>${amanLaporan(item.akun || "-")}</td>
                <td>${amanLaporan(item.kategori || "-")}</td>
                <td>${amanLaporan(item.keterangan || "-")}</td>
                <td>${item.tipe === "MASUK"
                    ? formatRupiah(item.jumlah)
                    : "-"}</td>
                <td>${item.tipe === "KELUAR"
                    ? formatRupiah(item.jumlah)
                    : "-"}</td>
            </tr>
        `).join("");

        hasil.innerHTML = `
            <h4>Periode ${tanggalAwal} sampai ${tanggalAkhir}</h4>

            <h4>Arus Kas</h4>
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Saldo Awal KAS</span>
                    <strong>${formatRupiah(saldoAwalPeriodeKas)}</strong>
                </div>
                <div>
                    <span>Kas Masuk</span>
                    <strong>${formatRupiah(kasMasuk)}</strong>
                </div>
                <div>
                    <span>Kas Keluar</span>
                    <strong>${formatRupiah(kasKeluar)}</strong>
                </div>
                <div>
                    <span>Saldo Akhir KAS</span>
                    <strong>${formatRupiah(saldoAkhirKas)}</strong>
                </div>
            </div>

            <h4>Arus Bank</h4>
            <div class="ringkasan-laba-rugi">
                <div>
                    <span>Saldo Awal BANK</span>
                    <strong>${formatRupiah(saldoAwalPeriodeBank)}</strong>
                </div>
                <div>
                    <span>Bank Masuk</span>
                    <strong>${formatRupiah(bankMasuk)}</strong>
                </div>
                <div>
                    <span>Bank Keluar</span>
                    <strong>${formatRupiah(bankKeluar)}</strong>
                </div>
                <div>
                    <span>Saldo Akhir BANK</span>
                    <strong>${formatRupiah(saldoAkhirBank)}</strong>
                </div>
            </div>

            <h4>Rincian Transaksi</h4>
            <div class="tabel-responsif">
                <table>
                    <thead>
                        <tr>
                            <th>Tanggal</th>
                            <th>Akun</th>
                            <th>Kategori</th>
                            <th>Keterangan</th>
                            <th>Uang Masuk</th>
                            <th>Uang Keluar</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${baris || `
                            <tr>
                                <td colspan="6">
                                    Tidak ada transaksi pada periode ini.
                                </td>
                            </tr>
                        `}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        console.error("Gagal memuat laporan arus kas:", error);
        hasil.innerHTML = "<p>Gagal memuat laporan arus kas.</p>";
    }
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

function cetakLaporanPembelian() {
    const hasil = document.getElementById("hasilLaporanPembelian");

    if (!hasil || !hasil.querySelector("table")) {
        alert("Tampilkan laporan pembelian terlebih dahulu.");
        return;
    }

    const tanggalAwal =
        document.getElementById("tanggalAwalPembelian").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirPembelian").value;

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Laporan Pembelian AAF Store</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 20px;
                    color: #222;
                }

                h2 {
                    text-align: center;
                }

                h4 {
                    margin-top: 20px;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 12px;
                    font-size: 11px;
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
            <h2>LAPORAN PEMBELIAN BARANG AAF STORE</h2>
            <p>Periode: ${tanggalAwal} sampai ${tanggalAkhir}</p>
            <p>Tanggal cetak: ${new Date().toLocaleDateString("id-ID")}</p>
            ${hasil.innerHTML}
        </body>
        </html>
    `);

    jendelaCetak.document.close();
    jendelaCetak.focus();
    jendelaCetak.print();
}

function cetakLaporanUtang() {
    const hasil = document.getElementById("hasilLaporanUtang");

    if (!hasil || !hasil.querySelector("table")) {
        alert("Tampilkan laporan utang terlebih dahulu.");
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
            <title>Laporan Utang Pemasok AAF Store</title>
            <style>
                body {
                    font-family: Arial, sans-serif;
                    padding: 20px;
                    color: #222;
                }

                h2 {
                    text-align: center;
                }

                h4 {
                    margin-top: 25px;
                }

                table {
                    width: 100%;
                    border-collapse: collapse;
                    margin-top: 12px;
                    font-size: 11px;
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
            <h2>LAPORAN UTANG PEMASOK AAF STORE</h2>
            <p>Tanggal cetak: ${new Date().toLocaleDateString("id-ID")}</p>
            ${hasil.innerHTML}
        </body>
        </html>
    `);

    jendelaCetak.document.close();
    jendelaCetak.focus();
    jendelaCetak.print();
}

function cetakLaporanArusKas() {
    const hasil = document.getElementById("hasilLaporanArusKas");

    if (!hasil || !hasil.querySelector("table")) {
        alert("Tampilkan laporan arus kas terlebih dahulu.");
        return;
    }

    const tanggalAwal =
        document.getElementById("tanggalAwalArusKas").value;

    const tanggalAkhir =
        document.getElementById("tanggalAkhirArusKas").value;

    const jendelaCetak = window.open("", "_blank");

    if (!jendelaCetak) {
        alert("Izinkan pop-up untuk mencetak laporan.");
        return;
    }

    jendelaCetak.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>Laporan Arus Kas AAF Store</title>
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
                    margin-top: 15px;
                    font-size: 11px;
                }

                th, td {
                    border: 1px solid #333;
                    padding: 8px;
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
            <h2>LAPORAN ARUS KAS AAF STORE</h2>
            <p>Periode: ${tanggalAwal} sampai ${tanggalAkhir}</p>
            ${hasil.innerHTML}
        </body>
        </html>
    `);

    jendelaCetak.document.close();
    jendelaCetak.focus();
    jendelaCetak.print();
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