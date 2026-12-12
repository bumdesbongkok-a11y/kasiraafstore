
import { db } from "./firebase.js";
import { BrowserMultiFormatReader } from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    collection,
    onSnapshot,
    doc,
    runTransaction,
    query,
    where,
    getDocs
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarProdukKasir = [];
let keranjangKasir = [];
let pembacaBarcode = null;
let kontrolScannerBarcode = null;
let kameraScannerAktif = false;

export function inisialisasiKasir() {
    const halaman = document.getElementById("kasir");
    if (!halaman) return;

    document.getElementById("cariProdukKasir")
        .addEventListener("input", cariProdukKasir);
		
		document.getElementById("cariProdukKasir")
    .addEventListener("keydown", bacaBarcodeUSB);

    document.getElementById("hasilPencarianKasir")
        .addEventListener("click", pilihProdukKasir);

    document.getElementById("daftarKeranjang")
        .addEventListener("click", aksiKeranjangKasir);

    document.getElementById("diskonTransaksi")
        .addEventListener("input", hitungTotalKasir);
		
		document.getElementById("uangDiterimaKasir")
    .addEventListener("input", hitungTotalKasir);
	
	document.getElementById("tombolSelesaikanTransaksi")
    .addEventListener("click", simpanTransaksiKasir);
	
	document.getElementById("tombolScanBarcode")
    .addEventListener("click", mulaiScannerBarcode);

document.getElementById("tombolTutupScanner")
    .addEventListener("click", tutupScannerBarcode);

    muatProdukKasir();
}

function muatProdukKasir() {
    onSnapshot(
        collection(db, "produk"),
        snapshot => {
            daftarProdukKasir = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            cariProdukKasir();
            tampilkanKeranjangKasir();
        },
        error => {
            console.error("Gagal memuat produk kasir:", error);
            document.getElementById("hasilPencarianKasir").innerHTML =
                "<p>Gagal memuat produk. Periksa koneksi internet.</p>";
        }
    );
}

function cariProdukKasir() {
    const kolomCari = document.getElementById("cariProdukKasir");
    const hasil = document.getElementById("hasilPencarianKasir");

    if (!kolomCari || !hasil) return;

    const kataKunci = kolomCari.value.trim().toLowerCase();

    if (!kataKunci) {
        hasil.innerHTML = "<p>Ketik nama produk atau barcode untuk mencari.</p>";
        return;
    }

    const produkDitemukan = daftarProdukKasir.filter(produk =>
        (produk.nama || "").toLowerCase().includes(kataKunci) ||
        (produk.barcode || "").toLowerCase().includes(kataKunci)
    );

    if (produkDitemukan.length === 0) {
        hasil.innerHTML = "<p>Produk tidak ditemukan.</p>";
        return;
    }

    hasil.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Nama Produk</th>
                    <th>Harga</th>
                    <th>Stok</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                ${produkDitemukan.map(produk => `
                    <tr>
                        <td>${aman(produk.nama)}</td>
                        <td>${formatRupiah(produk.hargaJual)}</td>
                        <td>${Number(produk.stok || 0)} ${aman(produk.satuan)}</td>
                        <td>
                            <button type="button"
                                class="tombolPilihProduk"
                                data-id="${aman(produk.id)}">
                                Pilih
                            </button>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

function pilihProdukKasir(event) {
    const tombol = event.target.closest(".tombolPilihProduk");
    if (!tombol) return;

    const produk = daftarProdukKasir.find(item => item.id === tombol.dataset.id);
    if (!produk) return;

    const stok = Number(produk.stok || 0);

    if (stok <= 0) {
        alert("Stok produk ini habis.");
        return;
    }

    const itemLama = keranjangKasir.find(item => item.id === produk.id);

    if (itemLama) {
        if (itemLama.jumlah + 1 > stok) {
            alert("Jumlah melebihi stok yang tersedia.");
            return;
        }

        itemLama.jumlah += 1;
    } else {
        keranjangKasir.push({
            id: produk.id,
            nama: produk.nama,
            satuan: produk.satuan,
            hargaJual: Number(produk.hargaJual || 0),
            stok: stok,
            jumlah: 1
        });
    }

    tampilkanKeranjangKasir();
}

function bacaBarcodeUSB(event) {
    if (event.key !== "Enter") return;

    const kolomCari = document.getElementById("cariProdukKasir");
    const barcode = kolomCari.value.trim();

    if (!barcode) return;

    event.preventDefault();

    const produk = daftarProdukKasir.find(item =>
        String(item.barcode || "").trim() === barcode
    );

    if (!produk) {
        alert("Barcode tidak ditemukan.");
        kolomCari.select();
        return;
    }

    const tombolSementara = {
        target: {
            closest: () => ({
                dataset: { id: produk.id }
            })
        }
    };

    pilihProdukKasir(tombolSementara);

    kolomCari.value = "";
    cariProdukKasir();
    kolomCari.focus();
}


function aksiKeranjangKasir(event) {
    const tombol = event.target.closest("[data-aksi]");
    if (!tombol) return;

    const id = tombol.dataset.id;
    const aksi = tombol.dataset.aksi;

    const item = keranjangKasir.find(produk => produk.id === id);
    if (!item) return;

    if (aksi === "tambah") {
        if (item.jumlah + 1 > item.stok) {
            alert("Jumlah melebihi stok yang tersedia.");
            return;
        }
        item.jumlah += 1;
    }

    if (aksi === "kurang") {
        item.jumlah -= 1;

        if (item.jumlah <= 0) {
            keranjangKasir = keranjangKasir.filter(produk => produk.id !== id);
        }
    }

    if (aksi === "hapus") {
        keranjangKasir = keranjangKasir.filter(produk => produk.id !== id);
    }

    tampilkanKeranjangKasir();
}

function tampilkanKeranjangKasir() {
    const daftar = document.getElementById("daftarKeranjang");

    if (!keranjangKasir.length) {
        daftar.innerHTML = "<p>Belum ada barang dalam keranjang.</p>";
        hitungTotalKasir();
        return;
    }

    daftar.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Produk</th>
                    <th>Harga</th>
                    <th>Jumlah</th>
                    <th>Total</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                ${keranjangKasir.map(item => `
                    <tr>
                        <td>${aman(item.nama)}</td>
                        <td>${formatRupiah(item.hargaJual)}</td>
                        <td>
                            <button type="button"
                                data-aksi="kurang"
                                data-id="${aman(item.id)}">−</button>
                            ${item.jumlah}
                            <button type="button"
                                data-aksi="tambah"
                                data-id="${aman(item.id)}">+</button>
                        </td>
                        <td>${formatRupiah(item.hargaJual * item.jumlah)}</td>
                        <td>
                            <button type="button"
                                data-aksi="hapus"
                                data-id="${aman(item.id)}">Hapus</button>
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;

    hitungTotalKasir();
}


function hitungTotalKasir() {
    const subtotal = keranjangKasir.reduce(
        (total, item) => total + item.hargaJual * item.jumlah,
        0
    );

    const kolomDiskon = document.getElementById("diskonTransaksi");
    const uangDiterima = Number(
        document.getElementById("uangDiterimaKasir").value || 0
    );

    const diskon = Math.max(0, Number(kolomDiskon?.value || 0));
    const totalDiskon = Math.min(diskon, subtotal);
    const totalBayar = subtotal - totalDiskon;
    const kembalian = Math.max(0, uangDiterima - totalBayar);

    document.getElementById("subtotalKasir").textContent =
        formatRupiah(subtotal);

    document.getElementById("totalDiskonKasir").textContent =
        formatRupiah(totalDiskon);

    document.getElementById("totalBayarKasir").textContent =
        formatRupiah(totalBayar);

    document.getElementById("kembalianKasir").textContent =
        formatRupiah(kembalian);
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
    }).format(Number(nilai || 0));
}


async function simpanTransaksiKasir() {
    if (keranjangKasir.length === 0) {
        alert("Keranjang belanja masih kosong.");
        return;
    }

    const metode = document.getElementById("metodePembayaranKasir").value;

    if (!metode) {
        alert("Pilih metode pembayaran terlebih dahulu.");
        return;
    }

    const subtotal = keranjangKasir.reduce(
        (total, item) => total + item.hargaJual * item.jumlah,
        0
    );

    const diskonInput = Math.max(
        0,
        Number(document.getElementById("diskonTransaksi").value || 0)
    );

    const diskon = Math.min(diskonInput, subtotal);
    const totalBayar = subtotal - diskon;
    const uangDiterima = Number(
        document.getElementById("uangDiterimaKasir").value || 0
    );

    if (metode === "TUNAI" && uangDiterima < totalBayar) {
        alert("Uang yang diterima masih kurang.");
        return;
    }

    const tombol = document.getElementById("tombolSelesaikanTransaksi");
    tombol.disabled = true;
    tombol.textContent = "Menyimpan transaksi...";

    try {
        const penjualanRef = doc(collection(db, "penjualan"));
		const pergerakanKasRef = doc(collection(db, "cash_movements"));
        const daftarItemRef = keranjangKasir.map(() => doc(collection(db, "penjualan_detail")));
        const tanggalSekarang = new Date();
        const tanggalPenjualan = [
            tanggalSekarang.getFullYear(),
            String(tanggalSekarang.getMonth() + 1).padStart(2, "0"),
            String(tanggalSekarang.getDate()).padStart(2, "0")
        ].join("-");

        await runTransaction(db, async transaksi => {
            const dataProduk = [];
            const dataBatch = [];

            // Membaca semua produk dan batch sebelum melakukan perubahan.
            for (const item of keranjangKasir) {
                const produkRef = doc(db, "produk", item.id);
                const hasilProduk = await transaksi.get(produkRef);

                if (!hasilProduk.exists()) {
                    throw new Error(`Produk ${item.nama} tidak ditemukan.`);
                }

                const data = hasilProduk.data();

                if (Number(data.stok || 0) < item.jumlah) {
                    throw new Error(`Stok ${item.nama} tidak mencukupi.`);
                }

                const queryBatch = query(
                    collection(db, "stok_batches"),
                    where("produkId", "==", item.id)
                );

                
const hasilBatchQuery = await getDocs(queryBatch);
const hasilBatch = [];

for (const dokumen of hasilBatchQuery.docs) {
    const snapshotBatch = await transaksi.get(dokumen.ref);

    if (snapshotBatch.exists()) {
        hasilBatch.push({
            ref: snapshotBatch.ref,
            ...snapshotBatch.data()
        });
    }
}

const batchTersedia = hasilBatch
    .filter(batch => Number(batch.sisaStok || 0) > 0)
    .sort((a, b) => {
        const tanggalA = String(a.tanggalPembelian || "");
        const tanggalB = String(b.tanggalPembelian || "");

        if (tanggalA !== tanggalB) {
            return tanggalA.localeCompare(tanggalB);
        }

        return String(a.dibuatPada || "")
            .localeCompare(String(b.dibuatPada || ""));
    });


                const totalBatch = batchTersedia.reduce(
                    (jumlah, batch) => jumlah + Number(batch.sisaStok || 0),
                    0
                );

                if (totalBatch < item.jumlah) {
                    throw new Error(
                        `Stok batch FIFO ${item.nama} tidak mencukupi. ` +
                        `Stok produk: ${data.stok}, stok batch: ${totalBatch}.`
                    );
                }

                dataProduk.push({
                    item,
                    produkRef,
                    stokSaatIni: Number(data.stok || 0)
                });

                dataBatch.push({
                    item,
                    batchTersedia
                });
            }

            // Menghitung alokasi FIFO dan HPP.
            const hasilAlokasi = [];

            for (let i = 0; i < keranjangKasir.length; i++) {
                const item = keranjangKasir[i];
                const batchTersedia = dataBatch[i].batchTersedia;
                let sisaKebutuhan = item.jumlah;
                let totalHpp = 0;
                const alokasi = [];

                for (const batch of batchTersedia) {
                    if (sisaKebutuhan <= 0) break;

                    const jumlahAmbil = Math.min(
                        sisaKebutuhan,
                        Number(batch.sisaStok)
                    );

                    const hargaBeli = Number(batch.hargaBeli || 0);

                    alokasi.push({
                        ref: batch.ref,
                        jumlahAmbil,
                        sisaBaru: Number(batch.sisaStok) - jumlahAmbil
                    });

                    totalHpp += jumlahAmbil * hargaBeli;
                    sisaKebutuhan -= jumlahAmbil;
                }

                if (sisaKebutuhan > 0) {
                    throw new Error(`Gagal menghitung FIFO untuk ${item.nama}.`);
                }

                hasilAlokasi.push({
                    item,
                    totalHpp,
                    alokasi
                });
            }

            // Membagi diskon secara proporsional ke setiap barang.
            let totalDiskonTerbagi = 0;

            for (let i = 0; i < hasilAlokasi.length; i++) {
                const hasil = hasilAlokasi[i];
                const nilaiBarang = hasil.item.hargaJual * hasil.item.jumlah;

                const diskonBarang = i === hasilAlokasi.length - 1
                    ? diskon - totalDiskonTerbagi
                    : subtotal > 0
                        ? Math.round(diskon * nilaiBarang / subtotal)
                        : 0;

                hasil.diskonBarang = diskonBarang;
                hasil.totalJual = nilaiBarang - diskonBarang;
                totalDiskonTerbagi += diskonBarang;
            }

            const totalHpp = hasilAlokasi.reduce(
                (total, hasil) => total + hasil.totalHpp,
                0
            );

            // Menyimpan transaksi utama.
            transaksi.set(penjualanRef, {
                nomorTransaksi: penjualanRef.id,
                tanggalPenjualan,
                subtotal,
                diskon,
                totalBayar,
                metodePembayaran: metode,
                uangDiterima: metode === "TUNAI" ? uangDiterima : totalBayar,
                kembalian: metode === "TUNAI" ? uangDiterima - totalBayar : 0,
                totalHpp,
                labaKotor: totalBayar - totalHpp,
                jumlahJenisBarang: keranjangKasir.length,
                status: "SELESAI",
                dibuatPada: tanggalSekarang
            });
			
			transaksi.set(pergerakanKasRef, {
    tipe: "MASUK",
    akun: metode === "TUNAI" ? "KAS" : "BANK",
    kategori: "PENJUALAN",
    jumlah: totalBayar,
    tanggal: tanggalPenjualan,
    keterangan: `Penjualan ${penjualanRef.id}`,
    penjualanId: penjualanRef.id,
    metodePembayaran: metode,
    dibuatPada: tanggalSekarang.toISOString()
});

            // Menyimpan detail barang dan mengurangi batch FIFO.
            for (let i = 0; i < hasilAlokasi.length; i++) {
                const hasil = hasilAlokasi[i];
                const item = hasil.item;

                transaksi.set(daftarItemRef[i], {
                    penjualanId: penjualanRef.id,
                    produkId: item.id,
                    namaProduk: item.nama,
                    satuan: item.satuan,
                    jumlah: item.jumlah,
                    hargaJual: item.hargaJual,
                    subtotal: item.hargaJual * item.jumlah,
                    diskon: hasil.diskonBarang,
                    total: hasil.totalJual,
                    totalHpp: hasil.totalHpp,
                    hppPerSatuan: hasil.totalHpp / item.jumlah,
                    alokasiFIFO: hasil.alokasi.map(alokasi => ({
                        jumlah: alokasi.jumlahAmbil,
                        batchId: alokasi.ref.id
                    }))
                });

                const dataProdukItem = dataProduk[i];

                transaksi.update(dataProdukItem.produkRef, {
                    stok: dataProdukItem.stokSaatIni - item.jumlah
                });

                for (const alokasi of hasil.alokasi) {
                    transaksi.update(alokasi.ref, {
                        sisaStok: alokasi.sisaBaru
                    });

                    const pergerakanRef = doc(collection(db, "stock_movements"));

                    transaksi.set(pergerakanRef, {
                        produkId: item.id,
                        namaProduk: item.nama,
                        jenis: "PENJUALAN",
                        jumlah: alokasi.jumlahAmbil,
                        batchId: alokasi.ref.id,
                        penjualanId: penjualanRef.id,
                        tanggal: tanggalPenjualan,
                        dibuatPada: tanggalSekarang
                    });
                }
            }
        });

        tampilkanStrukDigital({
    nomor: penjualanRef.id,
    tanggal: tanggalPenjualan,
    barang: keranjangKasir.map(item => ({
        nama: item.nama,
        satuan: item.satuan,
        jumlah: item.jumlah,
        hargaJual: item.hargaJual
    })),
    subtotal: subtotal,
    diskon: diskon,
    totalBayar: totalBayar,
    metode: metode,
    uangDiterima: metode === "TUNAI" ? uangDiterima : totalBayar,
    kembalian: metode === "TUNAI" ? uangDiterima - totalBayar : 0
});

alert("Transaksi berhasil disimpan.");

keranjangKasir = [];
        document.getElementById("diskonTransaksi").value = 0;
        document.getElementById("uangDiterimaKasir").value = "";
        document.getElementById("metodePembayaranKasir").value = "";

        tampilkanKeranjangKasir();

    } catch (error) {
        console.error("Gagal menyimpan transaksi:", error);
        alert("Transaksi gagal disimpan: " + error.message);
    } finally {
        tombol.disabled = false;
        tombol.textContent = "Selesaikan Transaksi";
    }
}


function tampilkanStrukDigital(data) {
    const areaStruk = document.getElementById("strukDigital");

    const daftarBarang = data.barang.map(item => `
        <tr>
            <td>${aman(item.nama)}</td>
            <td>${item.jumlah} ${aman(item.satuan)}</td>
            <td>${formatRupiah(item.hargaJual * item.jumlah)}</td>
        </tr>
    `).join("");

    areaStruk.innerHTML = `
        <div class="isi-struk">
            <h2>AAF STORE</h2>
            <p>Terima kasih telah berbelanja</p>
            <hr>

            <p>Nomor: ${aman(data.nomor)}</p>
            <p>Tanggal: ${aman(data.tanggal)}</p>

            <hr>

            <table>
                <thead>
                    <tr>
                        <th>Barang</th>
                        <th>Jumlah</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${daftarBarang}
                </tbody>
            </table>

            <hr>

            <p>Subtotal: ${formatRupiah(data.subtotal)}</p>
            <p>Diskon: ${formatRupiah(data.diskon)}</p>
            <h3>Total: ${formatRupiah(data.totalBayar)}</h3>

            <p>Pembayaran: ${aman(data.metode)}</p>
            <p>Uang diterima: ${formatRupiah(data.uangDiterima)}</p>
            <p>Kembalian: ${formatRupiah(data.kembalian)}</p>

            <hr>
            <p>Terima kasih atas kunjungan Anda.</p>
        </div>
    `;

    areaStruk.style.display = "block";
	
	    const tombolCetak = document.createElement("button");
    tombolCetak.type = "button";
    tombolCetak.textContent = "Cetak Struk";
    tombolCetak.id = "tombolCetakStruk";

    areaStruk.appendChild(tombolCetak);
	
	    tombolCetak.addEventListener("click", () => {
        window.print();
    });
}

function tutupScannerBarcode() {
    kameraScannerAktif = false;

    if (kontrolScannerBarcode) {
        kontrolScannerBarcode.stop();
        kontrolScannerBarcode = null;
    }

    const video = document.getElementById("videoScanner");
    const area = document.getElementById("areaScanner");

    if (video) {
        video.srcObject = null;
    }

    if (area) {
        area.style.display = "none";
    }
}


async function mulaiScannerBarcode() {
    const area = document.getElementById("areaScanner");
    const video = document.getElementById("videoScanner");

    try {
        area.style.display = "block";
        kameraScannerAktif = true;

        pembacaBarcode = new BrowserMultiFormatReader();

        pembacaBarcode.decodeFromVideoDevice(
            undefined,
            video,
            (hasil, error, controls) => {
                if (controls && !kontrolScannerBarcode) {
                    kontrolScannerBarcode = controls;
                }

                if (hasil && kameraScannerAktif) {
                    const kolomCari = document.getElementById("cariProdukKasir");

                    kolomCari.value = hasil.getText();
                    kolomCari.dispatchEvent(new Event("input"));

                    tutupScannerBarcode();
                }
            }
        ).catch(error => {
            console.error("Gagal membuka scanner:", error);
            tutupScannerBarcode();
            alert("Kamera tidak dapat dibuka. Periksa izin kamera browser.");
        });

    } catch (error) {
        console.error("Gagal memulai scanner:", error);
        tutupScannerBarcode();
        alert("Scanner barcode gagal dijalankan.");
    }
}


