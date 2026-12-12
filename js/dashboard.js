
import { db } from "./firebase.js";

import {
    collection,
    getDocs
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(angka);
}

export async function inisialisasiDashboard() {
    console.log("Modul Dashboard AAF Store siap.");

    await tampilkanRingkasanDashboard();

    // Perbarui ringkasan setiap kali Dashboard dibuka
    document.querySelectorAll('[data-halaman="dashboard"]').forEach(tombol => {
        tombol.addEventListener("click", tampilkanRingkasanDashboard);
    });
}

async function tampilkanRingkasanDashboard() {
    try {
        const hariIni = new Date().toLocaleDateString("en-CA");

        const [
            snapshotPenjualan,
            snapshotKeuangan,
            snapshotProduk
        ] = await Promise.all([
            getDocs(collection(db, "penjualan")),
            getDocs(collection(db, "cash_movements")),
            getDocs(collection(db, "produk"))
        ]);

        let omzet = 0;
        let totalHpp = 0;
        let pengeluaran = 0;
        let jumlahTransaksi = 0;
        let stokMenipis = 0;

        snapshotPenjualan.forEach(item => {
            const data = item.data();
            const tanggal = String(data.tanggalPenjualan || "").slice(0, 10);

            if (tanggal === hariIni && data.status === "SELESAI") {
                omzet += Number(data.totalBayar || 0);
                totalHpp += Number(data.totalHpp || 0);
                jumlahTransaksi++;
            }
        });

        snapshotKeuangan.forEach(item => {
            const data = item.data();
            const tanggal = String(data.tanggal || "").slice(0, 10);

            if (
                tanggal === hariIni &&
                data.kategori === "BIAYA_OPERASIONAL" &&
                data.tipe === "KELUAR"
            ) {
                pengeluaran += Number(data.jumlah || 0);
            }
        });

        snapshotProduk.forEach(item => {
            const data = item.data();
            const stok = Number(data.stok || 0);
            const minimum = Number(data.minimumStok || 0);

            if (stok <= minimum) {
                stokMenipis++;
            }
        });

        const labaKotor = omzet - totalHpp;
        const labaBersih = labaKotor - pengeluaran;

        document.getElementById("omzetHariIni").textContent =
            formatRupiah(omzet);

        document.getElementById("labaKotorHariIni").textContent =
            formatRupiah(labaKotor);

        document.getElementById("pengeluaranHariIni").textContent =
            formatRupiah(pengeluaran);

        document.getElementById("labaBersihHariIni").textContent =
            formatRupiah(labaBersih);

        document.getElementById("jumlahTransaksi").textContent =
            `${jumlahTransaksi} transaksi`;

        document.getElementById("jumlahStokMenipis").textContent =
            `${stokMenipis} produk`;

    } catch (error) {
        console.error("Gagal memuat Dashboard:", error);
    }
}
