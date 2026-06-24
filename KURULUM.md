# Borsa AI — Kurulum Rehberi

## 1. BACKEND KURULUM (Bilgisayarınızda)

### Python bağımlılıklarını yükle
```
cd backend
pip install -r requirements.txt
```

### Sunucuyu başlat
```
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Tarayıcıda test: http://localhost:8000/api/stocks

---

## 2. MOBİL UYGULAMA KURULUM

### Telefona Expo Go yükle
- Android: Play Store'dan "Expo Go" indir
- iPhone: App Store'dan "Expo Go" indir

### Backend IP adresini ayarla
1. Bilgisayarınızın yerel IP adresini öğrenin:
   - Windows: cmd'de `ipconfig` yaz → "IPv4 Address" satırı (örn: 192.168.1.45)
2. `mobile/src/services/api.js` dosyasını aç
3. `BASE_URL` değerini kendi IP adresinizle değiştir:
   ```
   const BASE_URL = 'http://192.168.1.45:8000';
   ```
   (localhost yazma! Telefon bunu bulamaz)

### Expo'yu başlat
```
cd mobile
npm start
```

QR kod çıkacak — Expo Go ile tara, uygulama açılır.

---

## UYGULAMA ÖZELLİKLERİ

- **Ana Ekran**: BIST30 tüm hisseler, filtre (AL/SAT/BEKLE)
- **Fırsatlar**: En güçlü 5 al sinyali
- **Detay Ekranı**:
  - Mevcut fiyat
  - Alım fiyatı (nereden al)
  - Satış hedefi (nerede sat)
  - Stop Loss (zarar kes)
  - RSI, MACD değerleri
  - Sinyal açıklamaları

## TEKNİK ANALİZ KURALLARI

| İndikatör | Al Sinyali | Sat Sinyali |
|-----------|-----------|-------------|
| RSI | < 30 (aşırı satım) | > 70 (aşırı alım) |
| MACD | MACD > Signal | MACD < Signal |
| Bollinger | Fiyat < Alt Bant | Fiyat > Üst Bant |
| EMA | EMA20 > EMA50 | EMA20 < EMA50 |

**Skor sistemi**: Her sinyal +1 veya -1 puan verir
- +3 ve üzeri → GÜÇLÜ AL
- +1 ile +2 → AL
- 0 → BEKLE
- -1 ile -2 → SAT
- -3 ve altı → GÜÇLÜ SAT

## UYARI
Bu uygulama yatırım tavsiyesi vermez.
Teknik analiz geçmiş verilere dayanır, gelecek fiyatları garanti etmez.
Yatırım kararlarınızı kendi araştırmanızla alın.
