
import { db } from "./firebase.js";
import { BrowserMultiFormatReader } from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    collection,
    doc,
    onSnapshot,
    runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarProdukPembelian = [];
let berhentiPantauProduk = null;
let berhentiPantauPembelian = null;
let pembacaBarcodeProduk = null;
let kontrolScannerProduk = null;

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
		
	document.getElementById("metodePembayaranPembelian")
    .addEventListener("change", event => {
        const area = document.getElementById("areaJatuhTempoPembelian");
        const tempo = event.target.value === "TEMPO";

        area.style.display = tempo ? "block" : "none";

        document.getElementById("jatuhTempoPembelian").required = tempo;
    });
	
	document.getElementById("tombolProdukBaru")
    .addEventListener("click", tampilkanFormProdukBaru);

	document.getElementById("tombolBatalProdukBaru")
    .addEventListener("click", sembunyikanFormProdukBaru);

	document.getElementById("tombolScanProdukBaru")
    .addEventListener("click", mulaiScannerProdukBaru);

	document.getElementById("tombolTutupScannerProdukBaru")
    .addEventListener("click", tutupScannerProdukBaru);


    muatProdukPembelian();
    muatRiwayatPembelian();
}



function tampilkanFormProdukBaru() {
    document.getElementById("formProdukBaruPembelian").style.display = "block";

    const pilihan = document.getElementById("produkPembelian");
    pilihan.disabled = true;
    pilihan.required = false;

    [
        "namaProdukBaruPembelian",
        "kategoriProdukBaruPembelian",
        "satuanProdukBaruPembelian",
        "hargaJualProdukBaruPembelian",
        "minimumStokProdukBaruPembelian"
    ].forEach(id => {
        document.getElementById(id).required = true;
    });
}

function sembunyikanFormProdukBaru() {
    document.getElementById("formProdukBaruPembelian").style.display = "none";

    const pilihan = document.getElementById("produkPembelian");
    pilihan.disabled = false;
    pilihan.required = true;

    [
        "namaProdukBaruPembelian",
        "kategoriProdukBaruPembelian",
        "satuanProdukBaruPembelian",
        "hargaJualProdukBaruPembelian",
        "minimumStokProdukBaruPembelian"
    ].forEach(id => {
        document.getElementById(id).required = false;
    });
}



async function mulaiScannerProdukBaru() {
    const area = document.getElementById("areaScannerProdukBaru");
    const video = document.getElementById("videoScannerProdukBaru");

    try {
        if (!pembacaBarcodeProduk) {
            pembacaBarcodeProduk = new BrowserMultiFormatReader();
        }

        area.style.display = "block";

        pembacaBarcodeProduk.decodeFromVideoDevice(
            undefined,
            video,
            (hasil, error, controls) => {
                if (controls) {
                    kontrolScannerProduk = controls;
                }

                if (hasil) {
                    document.getElementById(
                        "barcodeProdukBaruPembelian"
                    ).value = hasil.getText();

                    tutupScannerProdukBaru();
                }
            }
        ).catch(error => {
            console.error("Gagal membuka scanner produk:", error);
            tutupScannerProdukBaru();
            alert("Kamera tidak dapat dibuka. Periksa izin kamera.");
        });

    } catch (error) {
        console.error("Gagal memulai scanner produk:", error);
        tutupScannerProdukBaru();
        alert("Scanner barcode gagal dijalankan.");
    }
}

function tutupScannerProdukBaru() {
    if (kontrolScannerProduk) {
        kontrolScannerProduk.stop();
        kontrolScannerProduk = null;
    }

    const video = document.getElementById("videoScannerProdukBaru");
    const area = document.getElementById("areaScannerProdukBaru");

    if (video) video.srcObject = null;
    if (area) area.style.display = "none";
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
    const produkBaru = document.getElementById("formProdukBaruPembelian").style.display !== "none";

    const tanggal = document.getElementById("tanggalPembelian").value;
    const pemasok = document.getElementById("pemasokPembelian").value.trim();
    const jumlah = Number(document.getElementById("jumlahPembelian").value);
    const hargaBeli = Number(document.getElementById("hargaBeliPembelian").value);
    const metodePembayaran = document.getElementById("metodePembayaranPembelian").value;
    const jatuhTempo = document.getElementById("jatuhTempoPembelian").value;

    if (!tanggal || jumlah <= 0 || hargaBeli < 0) {
        alert("Periksa kembali tanggal, jumlah, dan harga beli.");
        return;
    }

    if (metodePembayaran === "TEMPO" && (!pemasok || !jatuhTempo)) {
        alert("Pembelian tempo wajib mencantumkan nama pemasok dan tanggal jatuh tempo.");
        return;
    }

    let dataProduk;

    if (produkBaru) {
        dataProduk = {
            nama: document.getElementById("namaProdukBaruPembelian").value.trim(),
            barcode: document.getElementById("barcodeProdukBaruPembelian").value.trim(),
            kategori: document.getElementById("kategoriProdukBaruPembelian").value.trim(),
            satuan: document.getElementById("satuanProdukBaruPembelian").value.trim(),
            hargaBeli,
            hargaJual: Number(document.getElementById("hargaJualProdukBaruPembelian").value),
            minimumStok: Number(document.getElementById("minimumStokProdukBaruPembelian").value)
        };

        if (
            !dataProduk.nama ||
            !dataProduk.kategori ||
            !dataProduk.satuan ||
            dataProduk.hargaJual < hargaBeli ||
            dataProduk.minimumStok < 0
        ) {
            alert("Periksa kembali data produk baru. Harga jual tidak boleh lebih rendah dari harga beli.");
            return;
        }

        const barcodeDuplikat = dataProduk.barcode &&
            daftarProdukPembelian.some(item => item.barcode === dataProduk.barcode);

        if (barcodeDuplikat) {
            alert("Barcode tersebut sudah terdaftar pada produk lain.");
            return;
        }

    } else {
        dataProduk = daftarProdukPembelian.find(item => item.id === produkId);

        if (!dataProduk) {
            alert("Silakan pilih produk yang benar.");
            return;
        }
    }

    const total = jumlah * hargaBeli;
    const waktuCatat = new Date().toISOString();

    const produkRef = produkBaru
        ? doc(collection(db, "produk"))
        : doc(db, "produk", produkId);

    const pembelianRef = doc(collection(db, "pembelian"));
    const batchRef = doc(collection(db, "stok_batches"));
    const utangRef = metodePembayaran === "TEMPO"
        ? doc(collection(db, "utang"))
        : null;

    try {
        await runTransaction(db, async transaksi => {
            if (produkBaru) {
                transaksi.set(produkRef, {
                    ...dataProduk,
                    stok: jumlah,
                    dibuatPada: waktuCatat
                });
            } else {
                const dataProdukFirestore = await transaksi.get(produkRef);

                if (!dataProdukFirestore.exists()) {
                    throw new Error("Produk tidak ditemukan.");
                }

                const stokLama = Number(dataProdukFirestore.data().stok || 0);

                transaksi.update(produkRef, {
                    stok: stokLama + jumlah,
                    hargaBeli
                });
            }

            transaksi.set(pembelianRef, {
                produkId: produkRef.id,
                namaProduk: dataProduk.nama,
                satuan: dataProduk.satuan,
                tanggal,
                pemasok,
                jumlah,
                hargaBeli,
                total,
                metodePembayaran,
                statusPembayaran: metodePembayaran === "TUNAI" ? "LUNAS" : "BELUM LUNAS",
                jatuhTempo: metodePembayaran === "TEMPO" ? jatuhTempo : null,
                batchId: batchRef.id,
                dibuatPada: waktuCatat
            });

            transaksi.set(batchRef, {
                produkId: produkRef.id,
                namaProduk: dataProduk.nama,
                tanggalPembelian: tanggal,
                pemasok,
                jumlahAwal: jumlah,
                sisaStok: jumlah,
                hargaBeli,
                total,
                pembelianId: pembelianRef.id,
                dibuatPada: waktuCatat
            });

            if (utangRef) {
                transaksi.set(utangRef, {
                    pembelianId: pembelianRef.id,
                    pemasok,
                    tanggal,
                    jatuhTempo,
                    totalUtang: total,
                    sisaUtang: total,
                    status: "BELUM LUNAS",
                    dibuatPada: waktuCatat
                });
            }
        });

        alert(produkBaru
            ? "Produk baru dan pembeliannya berhasil disimpan."
            : "Pembelian berhasil disimpan dan stok bertambah."
        );

        document.getElementById("formPembelian").reset();
        sembunyikanFormProdukBaru();

        document.getElementById("areaJatuhTempoPembelian").style.display = "none";
        document.getElementById("jatuhTempoPembelian").required = false;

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
