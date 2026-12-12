import { inisialisasiNavigasi } from "./navigasi.js";
import { inisialisasiProduk } from "./produk.js";
import { inisialisasiStok } from "./stok.js";
import {
    inisialisasiPembelian,
    inisialisasiReturPembelian
} from "./pembelian.js";
import { inisialisasiKasir } from "./kasir.js";
import { inisialisasiRiwayat } from "./riwayat.js";
import { inisialisasiUtang } from "./utang.js";
import { inisialisasiKeuangan } from "./keuangan.js";
import { inisialisasiLaporan } from "./laporan.js";
import { inisialisasiDashboard } from "./dashboard.js";

document.addEventListener("DOMContentLoaded", () => {
    console.log("Kasir AAF Store siap.");

    inisialisasiAplikasi();
});

function inisialisasiAplikasi() {
    inisialisasiDashboard();
    tampilkanTanggal();
    inisialisasiProduk();
	inisialisasiStok();
	inisialisasiPembelian();
	inisialisasiReturPembelian();
	inisialisasiUtang();
	inisialisasiKeuangan();
	inisialisasiLaporan();
	inisialisasiKasir();
	inisialisasiRiwayat();
    inisialisasiNavigasi();
    daftarkanServiceWorker();
}

function tampilkanDashboard() {
    console.log("Dashboard AAF Store berhasil dimuat.");
}

function tampilkanTanggal() {
    const elemenTanggal = document.getElementById("tanggalHariIni");

    if (!elemenTanggal) return;

    elemenTanggal.textContent = new Date().toLocaleDateString("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function daftarkanServiceWorker() {
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
        navigator.serviceWorker.register("./sw.js")
            .then(() => console.log("Service Worker berhasil didaftarkan."))
            .catch(error => console.error("Service Worker gagal:", error));
    }
}
