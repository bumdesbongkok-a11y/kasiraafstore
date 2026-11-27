
import { db } from "./firebase.js";

import {
    collection,
    doc,
    updateDoc,
    deleteDoc,
    onSnapshot,
    runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarProduk = [];
let produkSedangDiedit = null;
let berhentiMemantauProduk = null;

export function inisialisasiProduk() {
    const halaman = document.getElementById("produk");

    if (!halaman) return;

    halaman.innerHTML = `
        <h2>Data Produk</h2>

        <div class="produk-form">
            <h3 id="judulFormProduk">Tambah Produk</h3>

            <form id="formProduk">
                <label>Nama Produk</label>
                <input type="text" id="namaProduk" required
                    placeholder="Contoh: Beras Ramos">

                <label>Barcode (Opsional)</label>
                <input type="text" id="barcodeProduk"
                    placeholder="Scan atau masukkan barcode">

                <label>Kategori</label>
                <input type="text" id="kategoriProduk" required
                    placeholder="Contoh: Sembako">

                <label>Satuan</label>
                <select id="satuanProduk" required>
                    <option value="">Pilih satuan</option>
                    <option value="pcs">Pcs</option>
                    <option value="kg">Kg</option>
                    <option value="gram">Gram</option>
                    <option value="liter">Liter</option>
                    <option value="botol">Botol</option>
                    <option value="bungkus">Bungkus</option>
                    <option value="dus">Dus</option>
                    <option value="tabung">Tabung</option>
                </select>

                <label>Harga Beli</label>
                <input type="number" id="hargaBeliProduk"
                    min="0" required placeholder="Harga beli">

                <label>Harga Jual</label>
                <input type="number" id="hargaJualProduk"
                    min="0" required placeholder="Harga jual">

                <label>Stok Awal</label>
                <input type="number" id="stokProduk"
                    min="0" step="0.001" required placeholder="Jumlah stok">

                <small id="keteranganStokProduk">
                    Stok awal akan otomatis dicatat sebagai batch FIFO.
                </small>

                <label>Minimum Stok</label>
                <input type="number" id="minimumStokProduk"
                    min="0" step="0.001" value="5" required>

                <button type="submit" id="tombolSimpanProduk">
                    Simpan Produk
                </button>

                <button type="button" id="tombolBatalEdit"
                    style="display:none">
                    Batal Edit
                </button>
            </form>
        </div>

        <div class="produk-daftar">
            <h3>Daftar Produk</h3>

            <input type="search" id="cariProduk"
                placeholder="Cari nama atau barcode produk">

            <div id="tabelProduk">
                <p>Memuat data produk...</p>
            </div>
        </div>
    `;

    document.getElementById("formProduk")
        .addEventListener("submit", simpanProduk);

    document.getElementById("cariProduk")
        .addEventListener("input", tampilkanProduk);

    document.getElementById("tombolBatalEdit")
        .addEventListener("click", batalEditProduk);

    document.getElementById("tabelProduk")
        .addEventListener("click", prosesAksiProduk);

    muatProduk();
}

function muatProduk() {
    if (berhentiMemantauProduk) {
        berhentiMemantauProduk();
    }

    berhentiMemantauProduk = onSnapshot(
        collection(db, "produk"),
        snapshot => {
            daftarProduk = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            tampilkanProduk();
        },
        error => {
            console.error("Gagal memuat produk:", error);
            document.getElementById("tabelProduk").innerHTML =
                "<p>Gagal memuat produk. Periksa koneksi dan izin database.</p>";
        }
    );
}

async function simpanProduk(event) {
    event.preventDefault();

    const produk = {
        nama: document.getElementById("namaProduk").value.trim(),
        barcode: document.getElementById("barcodeProduk").value.trim(),
        kategori: document.getElementById("kategoriProduk").value.trim(),
        satuan: document.getElementById("satuanProduk").value,
        hargaBeli: Number(document.getElementById("hargaBeliProduk").value),
        hargaJual: Number(document.getElementById("hargaJualProduk").value),
        minimumStok: Number(document.getElementById("minimumStokProduk").value)
    };

    const stokAwal = Number(
        document.getElementById("stokProduk").value
    );

    if (!produk.nama || !produk.kategori || !produk.satuan) {
        alert("Lengkapi data produk terlebih dahulu.");
        return;
    }

    if (
        produk.hargaBeli < 0 ||
        produk.hargaJual < 0 ||
        stokAwal < 0 ||
        produk.minimumStok < 0
    ) {
        alert("Nilai harga dan stok tidak boleh negatif.");
        return;
    }

    if (produk.hargaJual < produk.hargaBeli) {
        alert("Harga jual lebih rendah dari harga beli.");
        return;
    }

    const tombolSimpan = document.getElementById("tombolSimpanProduk");
    tombolSimpan.disabled = true;

    try {
        if (produkSedangDiedit) {
            await updateDoc(
                doc(db, "produk", produkSedangDiedit),
                produk
            );

            alert("Data produk berhasil diperbarui.");
        } else {
            const produkRef = doc(collection(db, "produk"));
            const batchRef = stokAwal > 0
                ? doc(collection(db, "stok_batches"))
                : null;

            const waktuCatat = new Date().toISOString();
            const tanggalHariIni =
                new Date().toLocaleDateString("en-CA");

            await runTransaction(db, async transaksi => {
                transaksi.set(produkRef, {
                    ...produk,
                    stok: stokAwal,
                    dibuatPada: waktuCatat
                });

                if (batchRef) {
                    transaksi.set(batchRef, {
                        produkId: produkRef.id,
                        namaProduk: produk.nama,
                        jenis: "STOK_AWAL",
                        tanggalPembelian: tanggalHariIni,
                        pemasok: "Stok awal",
                        jumlahAwal: stokAwal,
                        sisaStok: stokAwal,
                        hargaBeli: produk.hargaBeli,
                        total: stokAwal * produk.hargaBeli,
                        pembelianId: null,
                        dibuatPada: waktuCatat
                    });
                }
            });

            alert(
                stokAwal > 0
                    ? "Produk berhasil ditambahkan dan batch FIFO stok awal berhasil dibuat."
                    : "Produk berhasil ditambahkan tanpa stok awal."
            );
        }

        batalEditProduk();

    } catch (error) {
        console.error("Gagal menyimpan produk:", error);
        alert("Produk gagal disimpan: " + error.message);
    } finally {
        tombolSimpan.disabled = false;
    }
}

function tampilkanProduk() {
    const kolomCari = document.getElementById("cariProduk");
    const tabel = document.getElementById("tabelProduk");

    if (!kolomCari || !tabel) return;

    const kataKunci = kolomCari.value.toLowerCase();

    const hasil = daftarProduk.filter(produk =>
        (produk.nama || "").toLowerCase().includes(kataKunci) ||
        (produk.barcode || "").toLowerCase().includes(kataKunci)
    );

    if (hasil.length === 0) {
        tabel.innerHTML = "<p>Belum ada produk.</p>";
        return;
    }

    tabel.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Produk</th>
                        <th>Harga Jual</th>
                        <th>Stok</th>
                        <th>Satuan</th>
                        <th>Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    ${hasil.map(produk => `
                        <tr>
                            <td>${aman(produk.nama)}</td>
                            <td>${formatRupiah(produk.hargaJual)}</td>
                            <td>${produk.stok}</td>
                            <td>${aman(produk.satuan)}</td>
                            <td>
                                <button type="button"
                                    data-aksi="edit"
                                    data-id="${produk.id}">
                                    Edit
                                </button>

                                <button type="button"
                                    data-aksi="hapus"
                                    data-id="${produk.id}">
                                    Hapus
                                </button>
                            </td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
}

function prosesAksiProduk(event) {
    const tombol = event.target.closest("button[data-aksi]");

    if (!tombol) return;

    const id = tombol.dataset.id;

    if (tombol.dataset.aksi === "edit") {
        editProduk(id);
    } else if (tombol.dataset.aksi === "hapus") {
        hapusProduk(id);
    }
}

function editProduk(id) {
    const produk = daftarProduk.find(item => item.id === id);

    if (!produk) return;

    produkSedangDiedit = id;

    document.getElementById("namaProduk").value = produk.nama || "";
    document.getElementById("barcodeProduk").value = produk.barcode || "";
    document.getElementById("kategoriProduk").value = produk.kategori || "";
    document.getElementById("satuanProduk").value = produk.satuan || "";
    document.getElementById("hargaBeliProduk").value = produk.hargaBeli || 0;
    document.getElementById("hargaJualProduk").value = produk.hargaJual || 0;
    document.getElementById("stokProduk").value = produk.stok || 0;

    document.getElementById("stokProduk").disabled = true;

    document.getElementById("keteranganStokProduk").textContent =
        "Stok tidak dapat diubah melalui edit produk. Gunakan pencatatan stok.";

    document.getElementById("minimumStokProduk").value =
        produk.minimumStok || 0;

    document.getElementById("judulFormProduk").textContent = "Edit Produk";
    document.getElementById("tombolSimpanProduk").textContent =
        "Perbarui Produk";
    document.getElementById("tombolBatalEdit").style.display =
        "inline-block";

    document.getElementById("formProduk").scrollIntoView({
        behavior: "smooth"
    });
}

async function hapusProduk(id) {
    const produk = daftarProduk.find(item => item.id === id);

    if (!produk) return;

    if (Number(produk.stok || 0) > 0) {
        alert(
            "Produk masih memiliki stok. Habiskan atau keluarkan stok melalui pencatatan stok sebelum menghapus produk."
        );
        return;
    }

    if (!confirm(`Yakin ingin menghapus produk "${produk.nama}"?`)) {
        return;
    }

    try {
        await deleteDoc(doc(db, "produk", id));

        if (produkSedangDiedit === id) {
            batalEditProduk();
        }

        alert("Produk berhasil dihapus.");

    } catch (error) {
        console.error("Gagal menghapus produk:", error);
        alert("Produk gagal dihapus: " + error.message);
    }
}

function batalEditProduk() {
    produkSedangDiedit = null;

    document.getElementById("formProduk").reset();

    document.getElementById("stokProduk").disabled = false;

    document.getElementById("keteranganStokProduk").textContent =
        "Stok awal akan otomatis dicatat sebagai batch FIFO.";

    document.getElementById("judulFormProduk").textContent =
        "Tambah Produk";

    document.getElementById("tombolSimpanProduk").textContent =
        "Simpan Produk";

    document.getElementById("tombolBatalEdit").style.display =
        "none";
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
