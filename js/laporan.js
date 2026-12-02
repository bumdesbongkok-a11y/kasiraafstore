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

    tanggalAwal.value = awalBulan;
    tanggalAkhir.value = hariIni;

    document.getElementById("tombolTampilkanLabaRugi")
        .addEventListener("click", tampilkanLaporanLabaRugi);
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
                biayaOperasional += Number(data.jumlah || 0);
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