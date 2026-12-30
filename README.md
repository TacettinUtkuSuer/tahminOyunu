# 🎯 Tahmin Oyunu

Televizyonda ve telefonlarda aynı anda oynanan sayısal tahmin oyunu. En yakın tahmin en çok puanı alır.

| Kim | Adres |
|---|---|
| Oyuncular (telefon) | `https://tacettinutkusuer.github.io/tahminOyunu/` |
| Televizyon (master) | `https://tacettinutkusuer.github.io/tahminOyunu/#/master` |

---

## Kurulum (bir kez yapılır, yaklaşık 10 dakika)

Kod bilmen gerekmez. Bir bilgisayar, bu GitHub hesabı ve bir Google hesabı yeter. Ücret ve kredi kartı gerekmez.

Menü adları zamanla biraz değişebilir; parantez içindeki İngilizce adları ara.

### Bölüm 1: Siteyi aç (GitHub Pages)

1. Bu deponun **Settings** sayfasını aç: <https://github.com/TacettinUtkuSuer/tahminOyunu/settings/pages>
2. **Build and deployment** altında **Source** kutusunu bul.
3. Kutudan **GitHub Actions** seç. Kaydet düğmesi yoktur, seçince kaydedilir.

### Bölüm 2: Veritabanını aç (Firebase)

Firebase, telefonlarla televizyonu birbirine bağlayan ücretsiz Google hizmetidir.

**Projeyi oluştur**

1. <https://console.firebase.google.com> adresine gir, Google hesabınla oturum aç.
2. **Create a project** (Proje oluştur) düğmesine bas.
3. Ad olarak `tahmin-oyunu` yaz, devam et.
4. Google Analytics sorarsa **kapat**, gerekmiyor. Projeyi oluştur ve bitmesini bekle.

**Veritabanını oluştur**

5. Sol menüden **Databases & Storage → Realtime Database** seç. (Eski menüde **Build → Realtime Database**.)
   ⚠️ **Firestore Database** farklı bir üründür, onu seçme.
6. **Create Database** düğmesine bas.
7. Konum olarak **Belgium (europe-west1)** seç. Konum sonradan değiştirilemez.
8. **Start in locked mode** seç ve **Enable** de.

**Kuralları yapıştır**

9. Açılan sayfada üstteki **Rules** (Kurallar) sekmesine geç.
10. Kutudaki yazının **tamamını sil**.
11. [`database.rules.json`](database.rules.json) dosyasını aç, sağ üstteki kopyala simgesine bas, kutuya yapıştır.
12. **Publish** (Yayınla) düğmesine bas.

**Bağlantı bilgilerini al**

13. Sol menüdeki **⚙️ dişli → Project settings** (Proje ayarları) sayfasını aç.
14. **General** sekmesinde aşağıdaki **Your apps** bölümüne in, **`</>`** (Web) simgesine bas.
15. Takma ad olarak `tahmin` yaz. **Firebase Hosting kutusunu işaretleme.** **Register app** de.
16. Ekranda buna benzer bir kod çıkar. Bu sayfayı açık bırak:

    ```js
    const firebaseConfig = {
      apiKey: "AIza...",
      authDomain: "tahmin-oyunu-1234.firebaseapp.com",
      databaseURL: "https://tahmin-oyunu-1234-default-rtdb.europe-west1.firebasedatabase.app",
      projectId: "tahmin-oyunu-1234",
      storageBucket: "...",
      messagingSenderId: "...",
      appId: "..."
    };
    ```

    `databaseURL` satırı yoksa: **Realtime Database → Data** sekmesinde üstte `https://` ile başlayan adres odur.

### Bölüm 3: Bilgileri oyuna yapıştır

1. Şu dosyayı aç: [`src/firebaseConfig.js`](src/firebaseConfig.js)
2. Sağ üstteki **kalem** simgesine bas (Edit this file).
3. Her satırdaki boş tırnakların (`""`) arasına Firebase ekranındaki karşılığını yapıştır. Tırnakları ve virgülleri silme.
4. Yeşil **Commit changes...** düğmesine bas, açılan pencerede yine **Commit changes** de.

Bu bilgiler parola değildir, herkese açık depoda durmaları sorun olmaz.

### Bölüm 4: Kontrol et

1. [**Actions**](https://github.com/TacettinUtkuSuer/tahminOyunu/actions) sayfasını aç. En üstteki satır yeşil ✅ olunca site hazırdır (1-2 dakika).
2. Bilgisayarda master adresini aç: QR kod görünmeli.
3. Telefonla QR kodu okut, adını yaz: adın televizyon ekranında belirmeli.

Adın belirdiyse kurulum tamam.

---

## Oynanış

1. Bilgisayarı televizyona bağla, master adresini aç, `F11` ile tam ekran yap.
2. Herkes QR kodu okutup adını yazar.
3. **Süre** kutusundan soru başına süreyi seç (15-90 saniye ya da süresiz), sonra **10 / 15 / 20 soru başlat** düğmelerinden birine bas. Soru televizyonda ve telefonlarda aynı anda çıkar.
4. Herkes süre dolmadan tahminini gönderir; kilitlenene kadar değiştirebilir. Cevap verenlerin adı televizyonda yeşil yanar.
5. Süre dolunca girişler kendiliğinden kilitlenir ve doğru cevap açılır. Beklemek istemezsen **Cevaplar** düğmesine bas. O ana kadar göndermeyen 0 alır.
6. **Sonraki soru** ile devam et. Puanlar oyun bitene kadar gizlidir; son soruda **Kazananı göster** düğmesi sıralamayı sondan başa açar.

**Puanlar:** 1. → 100, 2. → 75, 3. → 55, 4. → 40, 5. → 25, sonrakiler → 10, göndermeyen → 0.
Doğru cevaba uzaklığı aynı olanlardan önce gönderen üst sırayı alır. Tahminini değiştirenin son gönderdiği an sayılır. Toplam puanı eşit olanlar kazananlığı paylaşır.

**Sayı yazma:** `1,25` ile `1.25` aynıdır. Binlik ayırıcı yoktur: bin iki yüz elli için `1250` yaz. Birim sorudadır.

**Diğer düğmeler:** *Geri al* bir önceki adıma döner. *Oyunu bitir* erken bitirir. *Oyuncuları temizle* ve *Soru geçmişini sıfırla* başlangıç ekranındadır. Çıkmış sorular master cihazın tarayıcısında tutulur; başka bilgisayarda geçmiş boş başlar.

## Sorun giderme

| Görünen | Çözüm |
|---|---|
| Site 404 veriyor | Bölüm 1'i yap. Sonra **Actions** → en üstteki satır → **Re-run all jobs**. |
| Actions satırı kırmızı ❌ | Çoğunlukla Bölüm 1 yapılmamıştır; yapıp **Re-run all jobs** de. |
| "Kurulum tamamlanmadı" | `src/firebaseConfig.js` içinde `databaseURL` boş. Yeni kaydettiysen 10 dakika bekleyip yenile. |
| "Veritabanı izin vermedi" | Bölüm 2, 9-12. adımları tekrarla, **Publish** demeyi unutma. |
| "Bağlantı kuruluyor…" kalıyor | İnterneti ve `databaseURL` adresinin eksiksiz olduğunu kontrol et. |
| "Firebase izin vermedi" | Kurallar eski kalmıştır. Bölüm 2, 9-12. adımları güncel dosyayla tekrarla. |
| "yeterli soru yok" | Soru geçmişini sıfırla veya `questions.json` dosyasına soru ekle. |

Parola olmadığı için master adresini bilen herkes oyunu yönetebilir; o adresi oyuncularla paylaşma.

---

## Geliştirici notları

- Derleme adımı yoktur; düz HTML/CSS/JS. `main` dalına her push testleri çalıştırıp siteyi yayınlar.
- `src/game.js` puanlama ve sayı kuralları, `src/firebase.js` veritabanı, `src/master.js` ve `src/player.js` ekranlar.
- `npm test` kuralları ve `questions.json` dosyasını doğrular.
- `vendor/` içinde Firebase JS SDK 13.5.1 (Apache-2.0) ve qrcode-generator (MIT) kopyaları vardır.
- Aynı anda tek oyun oynanır (`rooms/main`).
