# Labirent galeri

İllüstrasyon sayfası (`illustrasyon/index.html`) bu klasördeki dosyalarla çalışır. Düz liste `illustrasyon/liste.html`, "sıkıcı kısmı geç" düğmesi oraya gider.

## Görseller (`gorsel/`)
Hepsi yer tutucu. Kendi çizimini **aynı isimle** üstüne koyman yeter. Başka isim ya da uzantı (örn. .webp) kullanırsan `ayarlar.json > gorsel` içindeki yolu da değiştir.

| dosya | ne |
|---|---|
| karakter-dur.png | duran karakter |
| karakter-yuru-1.png, karakter-yuru-2.png | yürüme kareleri (`ayarlar.json > gorsel.karakter.yuru` listesine kare ekleyebilirsin) |
| cizim-yer-tutucu.png | duvardaki gri kutu |
| kapi.png, kapi-acik.png, kapi-gizli.png | kapı, girerken açılan kapı, gizli kapı |
| arka-plan.png | oda duvarı (yana doğru tekrar eder) |
| zemin.png | yer şeridi (yana doğru tekrar eder) |
| ok-sol.png, ok-sag.png, kapidan-gir.png | paneldeki düğmeler |
| atla.png | "sıkıcı kısmı geç" düğmesi |
| kapat.png | açılan çizimi kapatma |
| panel.png | alttaki kontrol panelinin zemini |

Bir odaya kendi duvarını vermek için odaya `"arka": "illustrasyon/labirent/gorsel/kirmizi-duvar.png"` (ve istersen `"zemin"`) yaz.

## Odalar
Müdüriyet > İllüstrasyon > LABİRENT ODALARI. Kaydedince `veri/site.json > galeri` içine yazılır. Hiç oda kaydedilmemişse `ayarlar.json > varsayilan` düzeni kullanılır.
- Kapılar iki yönlü: A'ya B kapısı ekleyince B'de A'ya dönüş kapısı kendiliğinden çıkar.
- `sira`: kapının önünde kaç çizim olsun (0 = en sol, yazılmazsa en sağ).
- Gizli oda / gizli kapı: levhası olmaz, GİR düğmesi çıkmaz; kapının önünde ↑ ya da kapıya dokunarak girilir.
- Çizimin odası Müdüriyet'teki ODA seçicisinden; "otomatik" olanlar odalara sırayla dağılır.

## Gerçek çizimleri göstermek
`ayarlar.json > gercekCizimler` değerini `true` yap; gri kutular yerine site.json'daki çizimler görünür, BELEŞ olanlarda İNDİR çıkar.

## Sonradan eklenecekler için kancalar
`labirent.js` sonunda `window.Labirent` var:
- `Labirent.on('adim' | 'yuru' | 'dur' | 'oda' | 'kapi' | 'ac' | 'kapa' | 'hazir', fn)` — animasyon, ses, canlı panel bunlara bağlanır.
- Sesler: `ayarlar.json > sesler` (adim, kapi, ac, kapa). Dosyayı `ses/` klasörüne koyup yolunu yaz.
- Canlı panel için boş katman: `#panelCanli` (panelin üstünde, tıklamaları engellemez).
