
import { db } from "./firebase.js";
import { BrowserMultiFormatReader } from "https://cdn.jsdelivr.net/npm/@zxing/browser@0.1.5/+esm";

import {
    collection,
    doc,
    getDocs,
    onSnapshot,
    query,
    where,
    runTransaction
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

let daftarProdukPembelian = [];
let pembelianUntukRetur = null;
let daftarRiwayatPembelian = [];
let daftarBatchRetur = [];
let berhentiPantauProduk = null;
let berhentiPantauPembelian = null;
let berhentiPantauRetur = null;
let berhentiPantauDaftarRetur = null;
let pembacaBarcodeProduk = null;
let kontrolScannerProduk = null;



function bacaBarcodeUSBProdukBaru(event) {
    if (event.key !== "Enter") return;

    event.preventDefault();

    const kolomBarcode = document.getElementById(
        "barcodeProdukBaruPembelian"
    );

    const barcode = kolomBarcode.value.trim();

    if (!barcode) return;

    kolomBarcode.value = barcode;

    const duplikat = daftarProdukPembelian.some(item =>
        String(item.barcode || "").trim() === barcode
    );

    if (duplikat) {
        alert("Barcode tersebut sudah terdaftar pada produk lain.");
        kolomBarcode.select();
        return;
    }

    document.getElementById("namaProdukBaruPembelian").focus();
}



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
	
	document.getElementById("barcodeProdukBaruPembelian")
    .addEventListener("keydown", bacaBarcodeUSBProdukBaru);

	document.getElementById("tombolTutupScannerProdukBaru")
    .addEventListener("click", tutupScannerProdukBaru);


    muatProdukPembelian();
    muatRiwayatPembelian();
	
	
	
	document.getElementById("tabelPembelian")
    .addEventListener("click", event => {
        const tombol = event.target.closest(".tombol-retur-pembelian");

        if (!tombol) return;

        tampilkanFormReturPembelian(tombol.dataset.id);
    });
	
}

export function inisialisasiReturPembelian() {
    const halaman = document.getElementById("retur");

    if (!halaman) return;

    document.getElementById("jumlahReturPembelian")
        .addEventListener("input", () => {
            if (!pembelianUntukRetur) return;

            const inputJumlah = document.getElementById("jumlahReturPembelian");
let jumlah = Number(inputJumlah.value);

const maksimal = Number(inputJumlah.max);

if (jumlah > maksimal) {
    jumlah = maksimal;
    inputJumlah.value = maksimal;
}

            const total = jumlah * Number(pembelianUntukRetur.hargaBeli);

            document.getElementById("totalReturPembelian").textContent =
                formatRupiah(total);
        });

    document.getElementById("tombolBatalReturPembelian")
        .addEventListener("click", () => {
            document.getElementById("areaFormReturPembelian")
                .style.display = "none";

            pembelianUntukRetur = null;
        });

    document.getElementById("tombolSimpanReturPembelian")
        .addEventListener("click", simpanReturPembelian);
		
		document.getElementById("daftarPilihanRetur")
    .addEventListener("click", event => {
        const tombol = event.target.closest(".tombol-pilih-retur");

        if (!tombol) return;

        tampilkanFormReturPembelian(tombol.dataset.id);
    });

    muatRiwayatReturPembelian();
	muatDaftarPilihanRetur();
}

function muatDaftarPilihanRetur() {
    const wadah = document.getElementById("daftarPilihanRetur");

    if (!wadah) return;

    if (berhentiPantauDaftarRetur) {
        berhentiPantauDaftarRetur();
    }

    wadah.innerHTML = "<p>Memuat daftar pembelian...</p>";

    let dataPembelian = [];
    let dataBatch = [];
    let pembelianSiap = false;
    let batchSiap = false;

    function tampilkanJikaSiap() {
        if (!pembelianSiap || !batchSiap) return;

        daftarBatchRetur = dataBatch;

        const daftar = dataPembelian.filter(pembelian => {
            const batch = daftarBatchRetur.find(
                item => item.id === pembelian.batchId
            );

            if (!batch) return false;

            const sisaPembelian =
                Number(pembelian.jumlah) -
                Number(pembelian.jumlahDiretur || 0);

            return sisaPembelian > 0 &&
                Number(batch.sisaStok) > 0;
        });

        tampilkanDaftarPilihanRetur(daftar);
    }

    const berhentiPantauPembelianRetur = onSnapshot(
        collection(db, "pembelian"),
        snapshot => {
            dataPembelian = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            pembelianSiap = true;
            tampilkanJikaSiap();
        },
        error => {
            console.error("Gagal memantau pembelian:", error);
            wadah.innerHTML = "<p>Gagal memuat daftar pembelian.</p>";
        }
    );

    const berhentiPantauBatchRetur = onSnapshot(
        collection(db, "stok_batches"),
        snapshot => {
            dataBatch = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            batchSiap = true;
            tampilkanJikaSiap();
        },
        error => {
            console.error("Gagal memantau stok batch:", error);
            wadah.innerHTML = "<p>Gagal memuat stok batch.</p>";
        }
    );

    berhentiPantauDaftarRetur = () => {
        berhentiPantauPembelianRetur();
        berhentiPantauBatchRetur();
    };
}


function tampilkanDaftarPilihanRetur(daftar) {
    const wadah = document.getElementById("daftarPilihanRetur");

    if (daftar.length === 0) {
        wadah.innerHTML = "<p>Tidak ada barang yang tersedia untuk diretur.</p>";
        return;
    }

    wadah.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>Tanggal</th>
                    <th>Produk</th>
                    <th>Pemasok</th>
                    <th>Sisa Bisa Diretur</th>
                    <th>Stok Batch</th>
                    <th>Aksi</th>
                </tr>
            </thead>
            <tbody>
                ${daftar.map(item => {
                    const batch = daftarBatchRetur.find(
                        data => data.id === item.batchId
                    );

                    const sisaPembelian =
                        Number(item.jumlah) -
                        Number(item.jumlahDiretur || 0);

                    const stokBatch = Number(batch.sisaStok);

                    const maksimalRetur = Math.min(
                        sisaPembelian,
                        stokBatch
                    );

                    return `
                        <tr>
                            <td>${aman(item.tanggal)}</td>
                            <td>${aman(item.namaProduk)}</td>
                            <td>${aman(item.pemasok || "-")}</td>
                            <td>${maksimalRetur} ${aman(item.satuan)}</td>
                            <td>${stokBatch} ${aman(item.satuan)}</td>
                            <td>
                                <button type="button"
                                    class="tombol-pilih-retur"
                                    data-id="${item.id}">
                                    Pilih
                                </button>
                            </td>
                        </tr>
                    `;
                }).join("")}
            </tbody>
        </table>
    `;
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
	document.getElementById("barcodeProdukBaruPembelian").focus();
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
                    const kolomBarcode = document.getElementById(
    "barcodeProdukBaruPembelian"
);

kolomBarcode.value = hasil.getText();
kolomBarcode.focus();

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
	const refDaftarPotongan = collection(db, "saldo_potongan_pemasok");
	const pergerakanKasRef = metodePembayaran === "TUNAI"
    ? doc(collection(db, "cash_movements"))
    : null;
    const utangRef = metodePembayaran === "TEMPO"
        ? doc(collection(db, "utang"))
        : null;

    try {
    const hasilPotongan = pemasok
        ? await getDocs(
            query(
                refDaftarPotongan,
                where("pemasok", "==", pemasok)
            )
        )
        : { docs: [] };

    const daftarPotongan = hasilPotongan.docs.filter(item =>
        Number(item.data().sisaPotongan || 0) > 0
    );

    await runTransaction(db, async transaksi => {
		            const potonganTerbaru = [];

            for (const item of daftarPotongan) {
                const snapshotPotongan = await transaksi.get(item.ref);

                if (snapshotPotongan.exists()) {
                    const dataPotongan = snapshotPotongan.data();
                    const sisa = Number(dataPotongan.sisaPotongan || 0);

                    if (sisa > 0) {
                        potonganTerbaru.push({
                            ref: item.ref,
                            sisa: sisa
                        });
                    }
                }
            }

            let sisaPembelian = total;
            let totalPotonganDigunakan = 0;
            const rincianPotongan = [];

            for (const item of potonganTerbaru) {
                if (sisaPembelian <= 0) break;

                const digunakan = Math.min(
                    item.sisa,
                    sisaPembelian
                );

                sisaPembelian -= digunakan;
                totalPotonganDigunakan += digunakan;

                rincianPotongan.push({
                    ref: item.ref,
                    digunakan: digunakan,
                    sisaBaru: item.sisa - digunakan
                });
            }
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
				                totalPotonganDigunakan: totalPotonganDigunakan,
                nilaiPembayaranBersih: sisaPembelian,
                metodePembayaran,
                statusPembayaran: sisaPembelian <= 0
    ? "LUNAS"
    : metodePembayaran === "TUNAI"
        ? "LUNAS"
        : "BELUM LUNAS",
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
			
			            for (const item of rincianPotongan) {
                transaksi.update(item.ref, {
                    sisaPotongan: item.sisaBaru,
                    status: item.sisaBaru <= 0
                        ? "DIGUNAKAN"
                        : "BELUM DIGUNAKAN",
                    pembelianPenggunaTerakhir: pembelianRef.id,
                    diperbaruiPada: waktuCatat
                });
            }
			
			if (pergerakanKasRef && sisaPembelian > 0) {
    transaksi.set(pergerakanKasRef, {
        tipe: "KELUAR",
        akun: "KAS",
        kategori: "PEMBELIAN_TUNAI",
                jumlah: sisaPembelian,
        tanggal,
        keterangan: `Pembelian ${dataProduk.nama} dari ${pemasok || "pemasok"}`,
        pembelianId: pembelianRef.id,
        metodePembayaran: metodePembayaran,
        dibuatPada: waktuCatat
    });
}

            if (utangRef) {
                transaksi.set(utangRef, {
                    pembelianId: pembelianRef.id,
                    pemasok,
                    tanggal,
                    jatuhTempo,
					totalSebelumPotongan: total,
totalPotonganDigunakan: totalPotonganDigunakan,
                            totalUtang: sisaPembelian,
        sisaUtang: sisaPembelian,
                            status: sisaPembelian <= 0 ? "LUNAS" : "BELUM LUNAS",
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
daftarRiwayatPembelian = daftar;
            tampilkanRiwayatPembelian(daftar);
        },
        error => {
            console.error("Gagal memuat riwayat pembelian:", error);
            document.getElementById("tabelPembelian").innerHTML =
                "<p>Gagal memuat riwayat pembelian.</p>";
        }
    );
}


function muatRiwayatReturPembelian() {
    if (berhentiPantauRetur) berhentiPantauRetur();

    berhentiPantauRetur = onSnapshot(
        collection(db, "retur_pembelian"),
        snapshot => {
            const daftar = snapshot.docs.map(item => ({
                id: item.id,
                ...item.data()
            }));

            daftar.sort((a, b) =>
                (b.dibuatPada || "").localeCompare(a.dibuatPada || "")
            );

            tampilkanRiwayatReturPembelian(daftar);
        },
        error => {
            console.error("Gagal memuat riwayat retur:", error);
            document.getElementById("tabelReturPembelian").innerHTML =
                "<p>Gagal memuat riwayat retur.</p>";
        }
    );
}


function tampilkanRiwayatReturPembelian(daftar) {
    const area = document.getElementById("tabelReturPembelian");

    if (daftar.length === 0) {
        area.innerHTML = "<p>Belum ada riwayat retur pembelian.</p>";
        return;
    }

    area.innerHTML = `
        <div style="overflow-x:auto">
            <table>
                <thead>
                    <tr>
                        <th>Tanggal</th>
                        <th>Produk</th>
                        <th>Pemasok</th>
                        <th>Jumlah</th>
                        <th>Nilai Retur</th>
                        <th>Metode</th>
                        <th>Alasan</th>
                    </tr>
                </thead>
                <tbody>
                    ${daftar.map(item => `
                        <tr>
                            <td>${aman(item.tanggalRetur)}</td>
                            <td>${aman(item.namaProduk)}</td>
                            <td>${aman(item.pemasok || "-")}</td>
                            <td>${aman(item.jumlah)} ${aman(item.satuan)}</td>
                            <td>${formatRupiah(Number(item.totalRetur || 0))}</td>
                            <td>${aman(item.metodePembayaran)}</td>
                            <td>${aman(item.alasan)}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        </div>
    `;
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
<th>Total Pembelian</th>
<th>Potongan</th>
<th>Pembayaran Bersih</th>
<th>Aksi</th>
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
<td>${formatRupiah(item.totalPotonganDigunakan || 0)}</td>
<td>${formatRupiah(
    item.nilaiPembayaranBersih !== undefined
        ? item.nilaiPembayaranBersih
        : item.total
)}</td>
						<td>
    <button type="button" class="tombol-retur-pembelian"
        data-id="${item.id}">
        Retur
    </button>
</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    `;
}

function tampilkanFormReturPembelian(pembelianId) {
    const pembelian = daftarRiwayatPembelian.find(
        item => item.id === pembelianId
    );

    if (!pembelian) {
        alert("Data pembelian tidak ditemukan.");
        return;
    }

    pembelianUntukRetur = pembelian;
	
	document.querySelectorAll(".halaman").forEach(halaman => {
    halaman.style.display = "none";
});
document.getElementById("retur").style.display = "block";

document.querySelectorAll("[data-halaman]").forEach(tombol => {
    tombol.classList.remove("menu-aktif");
});

document.querySelector('[data-halaman="retur"]')
    .classList.add("menu-aktif");

    document.getElementById("informasiReturPembelian").textContent =
        `Produk: ${pembelian.namaProduk} | ` +
        `Pemasok: ${pembelian.pemasok || "-"} | ` +
        `Jumlah awal: ${pembelian.jumlah} ${pembelian.satuan} | ` +
        `Pembayaran: ${pembelian.metodePembayaran}`;

    const jumlah = document.getElementById("jumlahReturPembelian");

    jumlah.value = "";
    const batch = daftarBatchRetur.find(
    item => item.id === pembelian.batchId
);

const sisaPembelian =
    Number(pembelian.jumlah) -
    Number(pembelian.jumlahDiretur || 0);

jumlah.max = Math.min(
    sisaPembelian,
    Number(batch?.sisaStok || 0)
);

    document.getElementById("alasanReturPembelian").value = "";
    document.getElementById("totalReturPembelian").textContent = "Rp0";

    document.getElementById("areaFormReturPembelian")
        .style.display = "block";
}


async function simpanReturPembelian() {
    if (!pembelianUntukRetur) {
        alert("Pilih pembelian yang akan diretur.");
        return;
    }

    const pembelian = pembelianUntukRetur;
    const jumlah = Number(
        document.getElementById("jumlahReturPembelian").value
    );
    const alasan = document.getElementById("alasanReturPembelian")
        .value.trim();
		
		const metodePenyelesaian = document.getElementById(
    "metodePenyelesaianRetur"
).value;

    if (!Number.isFinite(jumlah) || jumlah <= 0) {
        alert("Masukkan jumlah retur yang benar.");
        return;
    }

    if (!alasan) {
        alert("Alasan retur harus diisi.");
        return;
    }

    const nilaiRetur = jumlah * Number(pembelian.hargaBeli);

    try {
        const refPembelian = doc(db, "pembelian", pembelian.id);
        const refBatch = doc(db, "stok_batches", pembelian.batchId);
        const refProduk = doc(db, "produk", pembelian.produkId);
        const refRetur = doc(collection(db, "retur_pembelian"));
		const refPergerakanKas = doc(collection(db, "cash_movements"));
		const refSaldoPotongan = doc(
    collection(db, "saldo_potongan_pemasok")
);

        let refUtang = null;

        if (pembelian.metodePembayaran === "TEMPO") {
            const hasilUtang = await getDocs(
                query(
                    collection(db, "utang"),
                    where("pembelianId", "==", pembelian.id)
                )
            );

            if (hasilUtang.empty) {
                throw new Error("Data utang pembelian tidak ditemukan.");
            }

            refUtang = hasilUtang.docs[0].ref;
        }

        await runTransaction(db, async transaksi => {
            const dataPembelian = await transaksi.get(refPembelian);
            const dataBatch = await transaksi.get(refBatch);
            const dataProduk = await transaksi.get(refProduk);

            if (!dataPembelian.exists() ||
                !dataBatch.exists() ||
                !dataProduk.exists()) {
                throw new Error("Data pembelian, batch, atau produk tidak ditemukan.");
            }

            const pembelianTerbaru = dataPembelian.data();
            const batch = dataBatch.data();
            const produk = dataProduk.data();

            const jumlahSudahDiretur =
                Number(pembelianTerbaru.jumlahDiretur || 0);

            if (jumlah + jumlahSudahDiretur >
                Number(pembelianTerbaru.jumlah)) {
                throw new Error("Jumlah retur melebihi jumlah pembelian.");
            }

            if (jumlah > Number(batch.sisaStok)) {
                throw new Error(
                    "Stok pada batch ini tidak cukup untuk diretur."
                );
            }

            if (jumlah > Number(produk.stok)) {
                throw new Error("Stok produk tidak mencukupi.");
            }

            let dataUtang = null;

            if (refUtang) {
                const snapshotUtang = await transaksi.get(refUtang);

                if (!snapshotUtang.exists()) {
                    throw new Error("Data utang tidak ditemukan.");
                }

                dataUtang = snapshotUtang.data();

                if (nilaiRetur > Number(dataUtang.sisaUtang)) {
                    throw new Error(
                        "Nilai retur melebihi sisa utang. Perlu penanganan khusus."
                    );
                }
            }

            const sisaBatch = Number(batch.sisaStok) - jumlah;
            const sisaProduk = Number(produk.stok) - jumlah;
            const totalDiretur = jumlahSudahDiretur + jumlah;

            transaksi.update(refBatch, {
                sisaStok: sisaBatch
            });

            transaksi.update(refProduk, {
                stok: sisaProduk
            });

            transaksi.update(refPembelian, {
                jumlahDiretur: totalDiretur,
                statusRetur:
                    totalDiretur >= Number(pembelianTerbaru.jumlah)
                        ? "DIRETUR"
                        : "SEBAGIAN"
            });

            if (refUtang && dataUtang) {
                const sisaUtang =
                    Number(dataUtang.sisaUtang) - nilaiRetur;

                transaksi.update(refUtang, {
                    sisaUtang: sisaUtang,
                    status: sisaUtang <= 0
                        ? "LUNAS"
                        : "BELUM LUNAS"
                });
            }
			
			if (
    pembelianTerbaru.metodePembayaran === "TUNAI" &&
    metodePenyelesaian === "KEMBALI_UANG"
) {
    transaksi.set(refPergerakanKas, {
        tipe: "MASUK",
        akun: "KAS",
        kategori: "RETUR_PEMBELIAN",
        jumlah: nilaiRetur,
        tanggal: new Date().toISOString().slice(0, 10),
        keterangan: `Pengembalian uang retur dari ${pembelianTerbaru.pemasok || "pemasok"}`,
        pembelianId: pembelian.id,
        returId: refRetur.id,
        metodePembayaran: "TUNAI",
        dibuatPada: new Date().toISOString()
    });
}
if (
    pembelianTerbaru.metodePembayaran === "TUNAI" &&
    metodePenyelesaian === "POTONGAN_PEMBELIAN"
) {
    transaksi.set(refSaldoPotongan, {
        pemasok: pembelianTerbaru.pemasok || "",
        pembelianId: pembelian.id,
        returId: refRetur.id,
        totalPotongan: nilaiRetur,
        sisaPotongan: nilaiRetur,
        tanggal: new Date().toISOString().slice(0, 10),
        status: "BELUM DIGUNAKAN",
        dibuatPada: new Date().toISOString()
    });
}

            transaksi.set(refRetur, {
                pembelianId: pembelian.id,
                batchId: pembelian.batchId,
                produkId: pembelian.produkId,
                namaProduk: pembelian.namaProduk,
                pemasok: pembelian.pemasok || "",
                jumlah: jumlah,
                satuan: pembelian.satuan,
                hargaBeli: Number(pembelian.hargaBeli),
                totalRetur: nilaiRetur,
                alasan: alasan,
                metodePembayaran: pembelian.metodePembayaran,
				metodePenyelesaian: metodePenyelesaian,
                tanggalRetur: new Date().toISOString().slice(0, 10),
                dibuatPada: new Date().toISOString()
            });
        });

        alert("Retur pembelian berhasil disimpan.");

        document.getElementById("areaFormReturPembelian")
            .style.display = "none";

        pembelianUntukRetur = null;
		await muatDaftarPilihanRetur();
        await muatRiwayatPembelian();

    } catch (error) {
        console.error("Gagal menyimpan retur:", error);
        alert("Gagal menyimpan retur: " + error.message);
    }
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
