import { db } from "./firebase.js";

import {
    collection,
    onSnapshot,
    doc,
    runTransaction,
    getDoc,
    setDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarPergerakanKas = [];
let nilaiSaldoAwalKas = 0;
let nilaiSaldoAwalBank = 0;

export function inisialisasiKeuangan() {
    console.log("Modul Keuangan AAF Store siap.");

    document.getElementById("tombolSimpanBiaya")
        .addEventListener("click", simpanBiayaOperasional);
		
		document.getElementById("tombolSimpanSaldoAwal")
    .addEventListener("click", simpanSaldoAwal);

muatSaldoAwal();

    document.getElementById("tanggalBiaya").value =
        new Date().toLocaleDateString("en-CA");

    muatPergerakanKas();
}

async function simpanSaldoAwal() {
    const saldoAwalKas = Number(
        document.getElementById("saldoAwalKas").value
    );

    const saldoAwalBank = Number(
        document.getElementById("saldoAwalBank").value
    );

    if (
        !Number.isFinite(saldoAwalKas) ||
        !Number.isFinite(saldoAwalBank) ||
        saldoAwalKas < 0 ||
        saldoAwalBank < 0
    ) {
        alert("Masukkan saldo awal KAS dan BANK yang valid.");
        return;
    }

    try {
        await setDoc(
            doc(db, "pengaturan_keuangan", "saldo_awal"),
            {
                saldoAwalKas,
                saldoAwalBank,
                diperbaruiPada: new Date().toISOString()
            }
        );

        alert("Saldo awal berhasil disimpan.");
		document.getElementById("saldoAwalKas").value = "";
document.getElementById("saldoAwalBank").value = "";

document.getElementById("saldoAwalKas").disabled = true;
document.getElementById("saldoAwalBank").disabled = true;
document.getElementById("tombolSimpanSaldoAwal").disabled = true;
    } catch (error) {
        console.error("Gagal menyimpan saldo awal:", error);
        alert("Saldo awal gagal disimpan: " + error.message);
    }
}

async function muatSaldoAwal() {
    try {
        const referensi = doc(
            db,
            "pengaturan_keuangan",
            "saldo_awal"
        );

        const snapshot = await getDoc(referensi);

        if (snapshot.exists()) {
            const data = snapshot.data();

            nilaiSaldoAwalKas = Number(data.saldoAwalKas || 0);
            nilaiSaldoAwalBank = Number(data.saldoAwalBank || 0);

            document.getElementById("saldoAwalKas").value = "";
            document.getElementById("saldoAwalBank").value = "";

            document.getElementById("saldoAwalKas").disabled = true;
            document.getElementById("saldoAwalBank").disabled = true;
            document.getElementById("tombolSimpanSaldoAwal").disabled = true;
        }
    } catch (error) {
        console.error("Gagal memuat saldo awal:", error);
    }
}

async function simpanBiayaOperasional() {
    const tanggal = document.getElementById("tanggalBiaya").value;
    const kategori = document.getElementById("kategoriBiaya").value;
    const keterangan = document.getElementById("keteranganBiaya").value.trim();
    const jumlah = Number(document.getElementById("jumlahBiaya").value);
    const akun = document.getElementById("akunBiaya").value;

    if (!tanggal || !kategori || !keterangan || !Number.isFinite(jumlah) || jumlah <= 0) {
        alert("Lengkapi tanggal, kategori, keterangan, dan jumlah biaya.");
        return;
    }

    const pergerakanRef = doc(collection(db, "cash_movements"));

    try {
        await runTransaction(db, async transaksi => {
            transaksi.set(pergerakanRef, {
                tipe: "KELUAR",
                akun,
                kategori: "BIAYA_OPERASIONAL",
                subKategori: kategori,
                jumlah,
                tanggal,
                keterangan,
                dibuatPada: new Date().toISOString()
            });
        });

        alert("Biaya operasional berhasil disimpan.");

        document.getElementById("kategoriBiaya").value = "";
        document.getElementById("keteranganBiaya").value = "";
        document.getElementById("jumlahBiaya").value = "";
        document.getElementById("akunBiaya").value = "KAS";

    } catch (error) {
        console.error("Gagal menyimpan biaya operasional:", error);
        alert("Biaya gagal disimpan: " + error.message);
    }
}

function muatPergerakanKas() {
    const wadah = document.getElementById("tabelRiwayatKeuangan");

    if (!wadah) return;

    onSnapshot(
        collection(db, "cash_movements"),
        snapshot => {
            daftarPergerakanKas = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            daftarPergerakanKas.sort((a, b) =>
                String(b.dibuatPada || "").localeCompare(
                    String(a.dibuatPada || "")
                )
            );

            tampilkanRingkasanKeuangan();
            tampilkanRiwayatKeuangan();
        },
        error => {
            console.error("Gagal memuat keuangan:", error);
            wadah.innerHTML = "<p>Gagal memuat data keuangan.</p>";
        }
    );
}

function tampilkanRingkasanKeuangan() {
    let kasMasuk = 0;
    let kasKeluar = 0;
    let bankMasuk = 0;
    let bankKeluar = 0;

    daftarPergerakanKas.forEach(item => {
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

    document.getElementById("kasMasuk").textContent =
    formatRupiah(kasMasuk);

document.getElementById("kasKeluar").textContent =
    formatRupiah(kasKeluar);

document.getElementById("saldoKas").textContent =
    formatRupiah(
        nilaiSaldoAwalKas + kasMasuk - kasKeluar
    );

document.getElementById("bankMasuk").textContent =
    formatRupiah(bankMasuk);

document.getElementById("bankKeluar").textContent =
    formatRupiah(bankKeluar);

document.getElementById("saldoBank").textContent =
    formatRupiah(
        nilaiSaldoAwalBank + bankMasuk - bankKeluar
    );
}

function tampilkanRiwayatKeuangan() {
    const wadah = document.getElementById("tabelRiwayatKeuangan");

    if (daftarPergerakanKas.length === 0) {
        wadah.innerHTML = "<p>Belum ada transaksi keuangan.</p>";
        return;
    }

    wadah.innerHTML = `
        <div class="tabel-responsif">
            <table>
                <thead>
                    <tr>
                        <th>Tanggal</th>
                        <th>Kategori</th>
                        <th>Keterangan</th>
                        <th>Akun</th>
                        <th>Jenis</th>
                        <th>Jumlah</th>
                    </tr>
                </thead>
                <tbody>
                    ${daftarPergerakanKas.map(item => `
                        <tr>
                            <td>${aman(item.tanggal || "-")}</td>
                            <td>${aman(item.kategori || "-")}</td>
                            <td>${aman(item.keterangan || "-")}</td>
                            <td>${aman(item.akun || "-")}</td>
                            <td>${aman(item.tipe || "-")}</td>
                            <td>${formatRupiah(item.jumlah)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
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