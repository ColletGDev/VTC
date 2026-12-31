# Virtual Touch · Qar evi

Brauzerdə işləyən 3D sosial oyun prototipi. Bir Node.js prosesi həm ön hissəni, həm Socket.IO otaqlarını, həm də WebRTC siqnal mübadiləsini təmin edir. Three.js, MediaPipe WASM və izləmə modelləri həmin serverdən gəlir.

## Render

1. ZIP-i çıxar. İçindəki faylları GitHub reposunun kökünə yerləşdir. Kökdə package.json, package-lock.json, render.yaml, server.js və public qovluğu olmalıdır.
2. Render-də New → Blueprint seç və reponu bağla. Alternativ olaraq New → Web Service, Node, Build Command olaraq `npm ci`, Start Command olaraq `npm start` seç. Bir instansiya işlət. Yalnız Static Site bu serveri işlədə bilməz.
3. Yayımdan sonra HTTPS ünvanını Chrome-da aç. Android fayl menecerindən HTML açmaqla server və kamera işləməyəcək.
4. “Otaq yarat” seç. Sol yuxarıdakı koda toxunub dəvət linkini dostuna göndər. Dostun linki açıb “Qoşul” seçir. Otaq boşaldıqda və server yenidən başladıqda kod silinir.

## Lokal sınaq

Node.js 22 və ya 24 ilə layihənin kökündə aşağıdakı əmrləri işə sal.

```sh
npm ci
npm test
npm start
```

Eyni kompüterdə http://localhost:3000 aç. Telefon üçün HTTPS istifadə et. Test ayrıca 3339 portunda müvəqqəti server açır.

## İdarəetmə

- Telefonda sol dairə ilə gəz, kənara qədər sürüşdürərək qaç. Boş sahəni sürüşdürüb kameranı döndər. FPS və TPS arasında keçmək üçün yuxarıdakı düyməyə toxun.
- PC-də WASD, Shift, Space, C, V, Q, F, E, H, M müvafiq olaraq hərəkət, qaçış, tullanma, oturma, baxış, salam, əl tutma, top, kamera və mikrofondur. Baxmaq üçün siçanı basıb sürüşdür.
- Dostuna yaxınlaş, “Əl tut” bas. Qarşı tərəf 10 saniyə ərzində qəbul edə bilər. Yanaşı gəzərkən əllər ortada birləşir. İstənilən tərəf buraxa bilər. Aradakı məsafə böyüsə əlaqə açılır.
- “Kamera” düyməsinə bas, icazə ver, işıqlı yerdə əllərini göstər. Kalibrləmə şaquli mərkəzi tənzimləyir. FPS-də hərəkətlərini yoxla. Topa yaxınlaş və baş barmaqla şəhadət barmağını birləşdir. Açıb yenidən birləşdirsən topu atacaqsan.
- Əlavə izləmə üçün ayarlarda “Əllər + üz + bədən” seç və kameranı yenidən aç. Bu rejim daha ağırdır. Əl, üz və duruş məlumatı itəndə uyğun standart animasiyalar işləyir. Dərinlik, bilək bucaqları və barmaq bükülməsi təxminidir. Bədən izləməsi dirsəkləri və oturma halını əhatə edir.
- Telefon zəif işləsə “Aşağı” qrafika, iki əl rejimi və üfüqi ekran seç. Məşq rejimi serverdən açılır, tək işləyir.

## Səs və məxfilik

Kamera görüntüsü lokal emal edilir. Otağa hərəkət göstəriciləri, avatar adı və rəngi ötürülür. Mikrofon əvvəlcə sönülüdür. Səs açıldıqda otaqdakı digər iştirakçılara WebRTC ilə ötürülür. Oyunçu sayına toxunaraq ayrı-ayrı səsləri özündə susdura bilərsən. Otaq kodunu yalnız tanıdığın insanlarla paylaş. Kod sahibinin girişinə əlavə hesab yoxlaması yoxdur.

Varsayılan bağlantı Google STUN istifadə edir. Birbaşa WebRTC əlaqəsi şəbəkə ünvanlarını iştirakçılara göstərə bilər. Bəzi mobil şəbəkələrdə səs üçün TURN tələb olunur. Render Environment sahələrinə TURN_URL, TURN_USER və TURN_PASS əlavə etmək mümkündür. Prototip bu məlumatları qoşulan müştərilərə verir. Yalnız qısamüddətli məhdud giriş istifadə et. İctimai yayımdan əvvəl hər sessiya üçün ayrıca müvəqqəti TURN girişləri, moderasiya və giriş nəzarəti əlavə et.

## Hüdudlar

Otaq limiti 16 nəfərdir. Səs birbaşa iştirakçılar arasında qurulduğuna görə kiçik dost qrupları tövsiyə edilir. Server vəziyyəti yaddaşda saxlayır. Oyunçu mövqeləri müştəridən alınır. Bu versiya rəqabətli və ya ictimai server üçün sərtləşdirilməyib. Topun otaq sərhədləri və döşəmə ilə sadə fizikası var. Mebel və əllər üçün tam fizika simulyasiyası yoxdur.

## Modellər

Google MediaPipe Tasks Vision. Model mənbələri aşağıdadır.

- https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task
- https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
- https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task

Asılılıqların versiyaları package-lock.json daxilindədir.

## Əlavə seçimlər

- Birbaşa səs qurulmasa mikrofonu söndür, ayarlarda “Səsi serverlə göndər” seç, sonra mikrofonu aç. Hər danışan bunu özündə seçir. Bu rejimdə 16 kHz mono səs serverdən keçir və otaq iştirakçılarına paylanır. Server səsi fayla yazmır. Server operatorunun səsə texniki çıxışı var.
- “Güzgü” kameranı avatarın qarşısına gətirir. Açıq sahədə istifadə et. FPS/TPS düyməsi ilə çıx.
- “Havada çək” aktiv olanda baş və şəhadət barmaqlarını birləşdirib hərəkət etdir. Əl jesti bu rejimdə top əvəzinə rəsm üçündür. Otaqdakı iştirakçılar cizgiləri canlı görür. Son 1200 xətt parçası cihazda saxlanır, yeni gələnlər əvvəlki cizgiləri görmür.
- “Şəkil çək” oyunun 3D görünüşünü PNG kimi saxlayır. Kamera önizləməsi kadra düşmür.
