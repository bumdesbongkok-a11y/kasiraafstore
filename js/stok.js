
import { db } from "./firebase.js";
import {
    collection,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarStok = [];

export function inisialisasiStok() {
    const halaman = document.getElementById("stok");

    if (!halaman) return;

    const kolomCari = document.getElementById("cariStok");

    if (kolomCari) {
        kolomCari.addEventListener("input", tampilkanStok);
    }

    muatDataStok();
}

function muatDataStok() {
    onSnapshot(
        collection(db, "produk"),
        snapshot => {
            daftarStok = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            tampilkanRingkasanStok();
            tampilkanStok();
        },
        error => {
            console.error("Gagal memuat stok:", error);

            document.getElementById("tabelPersediaan").innerHTML =
                "<p>Gagal memuat data persediaan.</p>";
        }
    );
}

function tampilkanRingkasanStok() {
    const totalProduk = daftarStok.length;

    const stokHabis = daftarStok.filter(
        produk => Number(produk.stok || 0) <= 0
    ).length;

    const stokMenipis = daftarStok.filter(
        produk =>
            Number(produk.stok || 0) > 0 &&
            Number(produk.stok || 0) <= Number(produk.minimumStok || 0)
    ).length;

    document.getElementById("totalProdukStok").textContent = totalProduk;
    document.getElementById("jumlahStokMenipis").textContent = stokMenipis;
    document.getElementById("jumlahStokHabis").textContent = stokHabis;
}

function tampilkanStok() {
    const kolomCari = document.getElementById("cariStok");
    const tabel = document.getElementById("tabelPersediaan");

    if (!kolomCari || !tabel) return;

    const kataKunci = kolomCari.value.toLowerCase();

    const hasil = daftarStok.filter(produk =>
        (produk.nama || "").toLowerCase().includes(kataKunci) ||
        (produk.barcode || "").toLowerCase().includes(kataKunci)
    );

    if (hasil.length === 0) {
        tabel.innerHTML = "<p>Belum ada data persediaan.</p>";
        return;
    }

    tabel.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Nama Produk</th>
                    <th>Barcode</th>
                    <th>Stok</th>
                    <th>Satuan</th>
                    <th>Minimum</th>
                    <th>Status</th>
                </tr>
            </thead>
            <tbody>
                ${hasil.map(produk => {
                    const stok = Number(produk.stok || 0);
                    const minimum = Number(produk.minimumStok || 0);

                    let status = "Aman";

                    if (stok <= 0) {
                        status = "Habis";
                    } else if (stok <= minimum) {
                        status = "Menipis";
                    }

                    return `
                        <tr>
                            <td>${aman(produk.nama)}</td>
                            <td>${aman(produk.barcode || "-")}</td>
                            <td>${stok}</td>
                            <td>${aman(produk.satuan)}</td>
                            <td>${minimum}</td>
                            <td>${status}</td>
                        </tr>
                    `;
                }).join("")}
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
