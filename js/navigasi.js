
export function inisialisasiNavigasi() {
    const tombolMenu = document.querySelectorAll("[data-halaman]");

    tombolMenu.forEach((tombol) => {
        tombol.addEventListener("click", () => {
            const tujuan = tombol.dataset.halaman;

            document.querySelectorAll(".halaman").forEach((halaman) => {
                halaman.style.display = "none";
            });

            const halamanTujuan = document.getElementById(tujuan);

            if (halamanTujuan) {
                halamanTujuan.style.display = "block";
            }

            document.querySelectorAll("[data-halaman]").forEach((item) => {
                item.classList.remove("menu-aktif");
            });

            tombol.classList.add("menu-aktif");
        });
    });
}
