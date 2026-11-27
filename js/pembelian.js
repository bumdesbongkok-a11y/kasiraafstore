
import { db } from "./firebase.js";

import {
    collection,
    doc,
    onSnapshot,
    runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarProdukPembelian = [];
let berhentiPantauProduk = null;
let berhentiPantauPembelian = null;

export function inisialisasiPembelian() {
    const halaman = document.getElementById("pembelian");

    if (!halaman) return;

    const tanggal = document.getElementById("tanggalPembelian");

    tanggal.value = new Date().toLocaleDateString("en-CA");

    document.getElementById("formPembelian")
        .addEventListener("submit", simpanPembelian);

    document.getElementById("jumlahPembelian")
        .addEventListener("input", hitungTotalPembelian);

    document.getElementById("hargaBeliPembelian")
        .addEventListener("input", hitungTotalPembelian);

    muatProdukPembelian();
    muatRiwayatPembelian();
}

function muatProdukPembelian() {
    if (berhentiPantauProduk) berhentiPantauProduk();

    berhentiPantauProduk = onSnapshot(
        collection(db, "produk"),
        snapshot => {
            daftarProdukPembelian = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            tampilkanPilihanProduk();
        },
        error => {
            console.error("Gagal memuat produk:", error);
            document.getElementById("produkPembelian").innerHTML =
                '<option value="">Gagal memuat produk</option>';
        }
    );
}

function tampilkanPilihanProduk() {
    const pilihan = document.getElementById("produkPembelian");

    pilihan.innerHTML = `
        <option value="">Pilih Produk</option>
        ${daftarProdukPembelian.map(produk => `
            <option value="${produk.id}">
                ${aman(produk.nama)} (${aman(produk.satuan)})
            </option>
        `).join("")}
    `;
}

function hitungTotalPembelian() {
    const jumlah = Number(
        document.getElementById("jumlahPembelian").value
    );

    const harga = Number(
        document.getElementById("hargaBeliPembelian").value
    );

    document.getElementById("totalPembelian").value =
        formatRupiah(jumlah * harga);
}

async function simpanPembelian(event) {
    event.preventDefault();

    const produkId = document.getElementById("produkPembelian").value;
    const produk = daftarProdukPembelian.find(item => item.id === produkId);

    if (!produk) {
        alert("Silakan pilih produk yang benar.");
        return;
    }

    const tanggal = document.getElementById("tanggalPembelian").value;
    const pemasok = document.getElementById("pemasokPembelian").value.trim();
    const jumlah = Number(document.getElementById("jumlahPembelian").value);
    const hargaBeli = Number(document.getElementById("hargaBeliPembelian").value);

    if (!tanggal || jumlah <= 0 || hargaBeli < 0) {
        alert("Periksa kembali tanggal, jumlah, dan harga beli.");
        return;
    }

    const total = jumlah * hargaBeli;

    const produkRef = doc(db, "produk", produkId);
    const pembelianRef = doc(collection(db, "pembelian"));
    const batchRef = doc(collection(db, "stok_batches"));

    const waktuCatat = new Date().toISOString();

    try {
        await runTransaction(db, async transaksi => {
            const dataProduk = await transaksi.get(produkRef);

            if (!dataProduk.exists()) {
                throw new Error("Produk tidak ditemukan.");
            }

            const stokLama = Number(dataProduk.data().stok || 0);

            transaksi.update(produkRef, {
                stok: stokLama + jumlah,
                hargaBeli: hargaBeli
            });

            transaksi.set(pembelianRef, {
                produkId,
                namaProduk: produk.nama,
                satuan: produk.satuan,
                tanggal,
                pemasok,
                jumlah,
                hargaBeli,
                total,
                batchId: batchRef.id,
                dibuatPada: waktuCatat
            });

            transaksi.set(batchRef, {
                produkId,
                namaProduk: produk.nama,
                tanggalPembelian: tanggal,
                pemasok,
                jumlahAwal: jumlah,
                sisaStok: jumlah,
                hargaBeli,
                total,
                pembelianId: pembelianRef.id,
                dibuatPada: waktuCatat
            });
        });

        alert("Pembelian berhasil disimpan dan stok bertambah.");

        document.getElementById("formPembelian").reset();
        document.getElementById("tanggalPembelian").value =
            new Date().toLocaleDateString("en-CA");

        document.getElementById("totalPembelian").value = "";

    } catch (error) {
        console.error("Gagal menyimpan pembelian:", error);
        alert("Pembelian gagal disimpan: " + error.message);
    }
}

function muatRiwayatPembelian() {
    if (berhentiPantauPembelian) berhentiPantauPembelian();

    berhentiPantauPembelian = onSnapshot(
        collection(db, "pembelian"),
        snapshot => {
            const daftar = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            daftar.sort((a, b) =>
                (b.dibuatPada || "").localeCompare(a.dibuatPada || "")
            );

            tampilkanRiwayatPembelian(daftar);
        },
        error => {
            console.error("Gagal memuat riwayat pembelian:", error);
            document.getElementById("tabelPembelian").innerHTML =
                "<p>Gagal memuat riwayat pembelian.</p>";
        }
    );
}

function tampilkanRiwayatPembelian(daftar) {
    const tabel = document.getElementById("tabelPembelian");

    if (daftar.length === 0) {
        tabel.innerHTML = "<p>Belum ada riwayat pembelian.</p>";
        return;
    }

    tabel.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Tanggal</th>
                    <th>Produk</th>
                    <th>Pemasok</th>
                    <th>Jumlah</th>
                    <th>Harga Beli</th>
                    <th>Total</th>
                </tr>
            </thead>
            <tbody>
                ${daftar.map(item => `
                    <tr>
                        <td>${aman(item.tanggal)}</td>
                        <td>${aman(item.namaProduk)}</td>
                        <td>${aman(item.pemasok || "-")}</td>
                        <td>${item.jumlah} ${aman(item.satuan)}</td>
                        <td>${formatRupiah(item.hargaBeli)}</td>
                        <td>${formatRupiah(item.total)}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

function aman(teks) {
    return String(teks ?? "").replace(/[&<>"']/g, karakter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[karakter]);
}

function formatRupiah(nilai) {
    return new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0
    }).format(nilai);
}
