
import { db } from "./firebase.js";

import {
    collection,
    onSnapshot,
    doc,
    runTransaction,
    addDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarUtangPemasok = [];
let utangUntukDibayar = null;
let berhentiPantauUtang = null;
let berhentiPantauRiwayatPelunasan = null;

export function inisialisasiUtang() {
    const wadah = document.getElementById("daftarUtangPemasok");

    wadah.addEventListener("click", event => {
        const tombol = event.target.closest(".tombol-pilih-utang");

        if (!tombol) return;

        tampilkanFormPelunasanUtang(tombol.dataset.id);
    });
	
	document.getElementById("tombolBatalPelunasanUtang")
    .addEventListener("click", () => {
        document.getElementById("areaFormPelunasanUtang")
            .style.display = "none";

        utangUntukDibayar = null;
    });
	
	document.getElementById("tombolSimpanPelunasanUtang")
    .addEventListener("click", simpanPelunasanUtang);

    muatDaftarUtangPemasok();
	muatRiwayatPelunasanUtang();
}


function muatDaftarUtangPemasok() {
    const wadah = document.getElementById("daftarUtangPemasok");

    if (!wadah) return;

    if (berhentiPantauUtang) {
        berhentiPantauUtang();
    }

    berhentiPantauUtang = onSnapshot(
        collection(db, "utang"),
        snapshot => {
            daftarUtangPemasok = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            daftarUtangPemasok.sort((a, b) =>
                (a.jatuhTempo || "").localeCompare(b.jatuhTempo || "")
            );

            tampilkanDaftarUtangPemasok();
        },
        error => {
            console.error("Gagal memuat daftar utang:", error);
            wadah.innerHTML = "<p>Gagal memuat daftar utang pemasok.</p>";
        }
    );
}

function tampilkanDaftarUtangPemasok() {
    const wadah = document.getElementById("daftarUtangPemasok");

    const daftar = daftarUtangPemasok.filter(item =>
        Number(item.sisaUtang || 0) > 0
    );

    if (daftar.length === 0) {
        wadah.innerHTML = "<p>Tidak ada utang pemasok yang belum lunas.</p>";
        return;
    }

    wadah.innerHTML = `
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
                        <th>Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    ${daftar.map(item => `
                        <tr>
                            <td>${aman(item.pemasok || "-")}</td>
                            <td>${aman(item.tanggal || "-")}</td>
                            <td>${aman(item.jatuhTempo || "-")}</td>
                            <td>${formatRupiah(item.totalUtang)}</td>
                            <td>${formatRupiah(item.sisaUtang)}</td>
                            <td>${aman(item.status || "BELUM LUNAS")}</td>
                            <td>
                                <button type="button"
                                    class="tombol-pilih-utang"
                                    data-id="${item.id}">
                                    Bayar
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}


function tampilkanFormPelunasanUtang(utangId) {
    const utang = daftarUtangPemasok.find(
        item => item.id === utangId
    );

    if (!utang) {
        alert("Data utang tidak ditemukan.");
        return;
    }

    utangUntukDibayar = utang;

    document.getElementById("informasiPelunasanUtang").textContent =
        `Pemasok: ${utang.pemasok || "-"} | ` +
        `Total Utang: ${formatRupiah(utang.totalUtang)} | ` +
        `Sisa Utang: ${formatRupiah(utang.sisaUtang)}`;

    const jumlah = document.getElementById("jumlahPelunasanUtang");

    jumlah.value = "";
    jumlah.min = 1;
    jumlah.max = Number(utang.sisaUtang);

    document.getElementById("tanggalPelunasanUtang").value =
        new Date().toLocaleDateString("en-CA");

    document.getElementById("metodePelunasanUtang").value = "TUNAI";
    document.getElementById("catatanPelunasanUtang").value = "";

    document.getElementById("areaFormPelunasanUtang")
        .style.display = "block";
}


async function simpanPelunasanUtang() {
    if (!utangUntukDibayar) {
        alert("Silakan pilih utang yang akan dibayar.");
        return;
    }

    const jumlah = Number(
        document.getElementById("jumlahPelunasanUtang").value
    );

    const tanggal = document.getElementById("tanggalPelunasanUtang").value;
    const metode = document.getElementById("metodePelunasanUtang").value;
    const catatan = document.getElementById("catatanPelunasanUtang").value.trim();

    if (!tanggal || !Number.isFinite(jumlah) || jumlah <= 0) {
        alert("Periksa kembali jumlah dan tanggal pembayaran.");
        return;
    }

    const utangId = utangUntukDibayar.id;
    const utangRef = doc(db, "utang", utangId);
    const pembayaranRef = doc(collection(db, "pelunasan_utang"));
	const pergerakanKasRef = doc(collection(db, "cash_movements"));

    try {
        await runTransaction(db, async transaksi => {
            const snapshot = await transaksi.get(utangRef);

            if (!snapshot.exists()) {
                throw new Error("Data utang tidak ditemukan.");
            }

            const dataUtang = snapshot.data();
            const sisaUtang = Number(dataUtang.sisaUtang || 0);

            if (jumlah > sisaUtang) {
                throw new Error("Pembayaran melebihi sisa utang.");
            }

            const sisaBaru = sisaUtang - jumlah;

            transaksi.update(utangRef, {
                sisaUtang: sisaBaru,
                status: sisaBaru === 0 ? "LUNAS" : "BELUM LUNAS"
            });

            transaksi.set(pembayaranRef, {
                utangId,
                pembelianId: dataUtang.pembelianId,
                pemasok: dataUtang.pemasok || "",
                tanggalPembayaran: tanggal,
                jumlahPembayaran: jumlah,
                metodePembayaran: metode,
                catatan,
                dibuatPada: new Date().toISOString()
            });
			
			transaksi.set(pergerakanKasRef, {
    tipe: "KELUAR",
    akun: metode === "TUNAI" ? "KAS" : "BANK",
    kategori: "PEMBAYARAN_UTANG_PEMASOK",
    jumlah,
    tanggal,
    keterangan: `Pembayaran utang pemasok ${dataUtang.pemasok || ""}`,
    utangId,
    pembelianId: dataUtang.pembelianId || "",
    metodePembayaran: metode,
    dibuatPada: new Date().toISOString()
});
			
        });

        alert("Pembayaran utang berhasil disimpan.");

        document.getElementById("areaFormPelunasanUtang")
            .style.display = "none";

        utangUntukDibayar = null;

    } catch (error) {
        console.error("Gagal menyimpan pelunasan utang:", error);
        alert("Pembayaran gagal disimpan: " + error.message);
    }
}


function aman(teks) {
    return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[karakter]);
}

function formatRupiah(angka) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(Number(angka) || 0);
}


function muatRiwayatPelunasanUtang() {
    const wadah = document.getElementById("riwayatPelunasanUtang");

    if (!wadah) return;

    if (berhentiPantauRiwayatPelunasan) {
        berhentiPantauRiwayatPelunasan();
    }

    berhentiPantauRiwayatPelunasan = onSnapshot(
        collection(db, "pelunasan_utang"),
        snapshot => {
            const daftar = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            daftar.sort((a, b) =>
                (b.dibuatPada || "").localeCompare(a.dibuatPada || "")
            );

            tampilkanRiwayatPelunasanUtang(daftar);
        },
        error => {
            console.error("Gagal memuat riwayat pelunasan:", error);
            wadah.innerHTML = "<p>Gagal memuat riwayat pembayaran.</p>";
        }
    );
}

function tampilkanRiwayatPelunasanUtang(daftar) {
    const wadah = document.getElementById("riwayatPelunasanUtang");

    if (daftar.length === 0) {
        wadah.innerHTML = "<p>Belum ada riwayat pembayaran utang.</p>";
        return;
    }

    wadah.innerHTML = `
        <div class="tabel-responsif">
            <table>
                <thead>
                    <tr>
                        <th>Tanggal</th>
                        <th>Pemasok</th>
                        <th>Jumlah Pembayaran</th>
                        <th>Metode</th>
                        <th>Catatan</th>
                    </tr>
                </thead>
                <tbody>
                    ${daftar.map(item => `
                        <tr>
                            <td>${aman(item.tanggalPembayaran || "-")}</td>
                            <td>${aman(item.pemasok || "-")}</td>
                            <td>${formatRupiah(item.jumlahPembayaran)}</td>
                            <td>${aman(item.metodePembayaran || "-")}</td>
                            <td>${aman(item.catatan || "-")}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}
