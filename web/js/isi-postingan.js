// Tautan, @nama, dan video YouTube di dalam teks postingan. Disusun sebagai elemen, tanpa innerHTML.
import { el } from "./tampilan.js";

const POLA = /(https?:\/\/[^\s<>"]+|(?<![\w@.])@[A-Za-z0-9_]+)/g;
const YOUTUBE = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;

export const tautanProfil = (nama) => "profile.html?u=" + encodeURIComponent(nama);

export function hiasTeks(dok, wadah) {
  const video = [];
  const isi = wadah.textContent.split(POLA).map((bagian, i) => {
    if (i % 2 === 0) return dok.createTextNode(bagian);
    if (bagian.startsWith("@")) return el(dok, "a", { kelas: "sebut", href: tautanProfil(bagian.slice(1)) }, bagian);
    const id = bagian.match(YOUTUBE)?.[1];
    if (id) video.push(id);
    return el(dok, "a", { href: bagian, target: "_blank", rel: "noopener noreferrer" }, bagian);
  });
  wadah.replaceChildren(...isi);
  for (const id of video.slice(0, 2)) {
    wadah.after(el(dok, "iframe", { kelas: "video", src: "https://www.youtube-nocookie.com/embed/" + id, title: "Video YouTube", loading: "lazy", allowfullscreen: "" }));
  }
}
