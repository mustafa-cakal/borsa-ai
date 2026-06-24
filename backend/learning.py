"""
Öz-öğrenen sinyal sistemi.

Tahminler kaydedilir → gerçek fiyat hareketiyle karşılaştırılır →
her indikatörün ağırlığı başarı oranına göre otomatik güncellenir.
"""

import sqlite3
import json
from datetime import datetime, timedelta
from pathlib import Path

# Railway'de /data volume'u kullan, yoksa proje dizininde sakla
import os
_data_dir = Path(os.environ.get("RAILWAY_VOLUME_MOUNT_PATH", Path(__file__).parent))
DB_PATH = _data_dir / "learning.db"

# Başlangıç ağırlıkları (eşit dağılım)
DEFAULT_WEIGHTS = {
    "rsi": 1.0,
    "macd": 1.0,
    "bollinger": 1.0,
    "ema": 1.0,
}

# Ağırlık sınırları — bir indikatör çok baskın veya çok zayıf olmasın
WEIGHT_MIN = 0.2
WEIGHT_MAX = 3.0


def init_db():
    """Veritabanı tablolarını oluştur."""
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS predictions (
                id          INTEGER PRIMARY KEY AUTOINCREMENT,
                symbol      TEXT NOT NULL,
                date        TEXT NOT NULL,
                price_at    REAL NOT NULL,
                action_en   TEXT NOT NULL,
                score       INTEGER NOT NULL,
                rsi_signal  INTEGER DEFAULT 0,
                macd_signal INTEGER DEFAULT 0,
                bb_signal   INTEGER DEFAULT 0,
                ema_signal  INTEGER DEFAULT 0,
                checked     INTEGER DEFAULT 0,
                correct     INTEGER,
                actual_change_pct REAL,
                created_at  TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS weights (
                indicator   TEXT PRIMARY KEY,
                weight      REAL NOT NULL,
                correct     INTEGER DEFAULT 0,
                total       INTEGER DEFAULT 0,
                updated_at  TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        # Ağırlıkları başlat (yoksa)
        for name, val in DEFAULT_WEIGHTS.items():
            conn.execute(
                "INSERT OR IGNORE INTO weights (indicator, weight) VALUES (?, ?)",
                (name, val)
            )
        conn.commit()


def get_weights() -> dict:
    """Mevcut indikatör ağırlıklarını döndür."""
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute("SELECT indicator, weight FROM weights").fetchall()
    return {r[0]: r[1] for r in rows} if rows else DEFAULT_WEIGHTS.copy()


def get_weight_stats() -> list:
    """İndikatör istatistiklerini döndür."""
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT indicator, weight, correct, total, updated_at FROM weights ORDER BY weight DESC"
        ).fetchall()
    result = []
    for r in rows:
        accuracy = round(r[2] / r[3] * 100, 1) if r[3] > 0 else None
        result.append({
            "indicator": r[0],
            "weight": round(r[1], 3),
            "correct": r[2],
            "total": r[3],
            "accuracy_pct": accuracy,
            "updated_at": r[4],
        })
    return result


def save_prediction(symbol: str, price: float, action_en: str, score: int,
                    rsi_sig: int, macd_sig: int, bb_sig: int, ema_sig: int):
    """Bir tahmin kaydını veritabanına ekle."""
    init_db()
    today = datetime.now().strftime("%Y-%m-%d")
    with sqlite3.connect(DB_PATH) as conn:
        # Aynı gün aynı hisse için tekrar kayıt ekleme
        existing = conn.execute(
            "SELECT id FROM predictions WHERE symbol=? AND date=?",
            (symbol, today)
        ).fetchone()
        if existing:
            return
        conn.execute("""
            INSERT INTO predictions
            (symbol, date, price_at, action_en, score,
             rsi_signal, macd_signal, bb_signal, ema_signal)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (symbol, today, price, action_en, score,
              rsi_sig, macd_sig, bb_sig, ema_sig))
        conn.commit()


def check_and_learn(get_price_fn):
    """
    3 günden eski, henüz kontrol edilmemiş tahminleri değerlendir.
    Tahmin AL ise fiyat yükseldiyse doğru, SAT ise fiyat düştüyse doğru.
    Ardından ağırlıkları güncelle.
    """
    init_db()
    cutoff = (datetime.now() - timedelta(days=3)).strftime("%Y-%m-%d")

    with sqlite3.connect(DB_PATH) as conn:
        pending = conn.execute("""
            SELECT id, symbol, date, price_at, action_en,
                   rsi_signal, macd_signal, bb_signal, ema_signal
            FROM predictions
            WHERE checked=0 AND date <= ?
        """, (cutoff,)).fetchall()

        learned = 0
        for row in pending:
            pid, symbol, date, old_price, action, r_sig, m_sig, b_sig, e_sig = row
            try:
                current_price = get_price_fn(symbol)
                if not current_price or current_price <= 0:
                    continue

                change_pct = (current_price - old_price) / old_price * 100

                # Tahmin doğru muydu?
                if action in ("BUY", "STRONG_BUY"):
                    correct = 1 if change_pct > 0.5 else 0
                elif action in ("SELL", "STRONG_SELL"):
                    correct = 1 if change_pct < -0.5 else 0
                else:
                    # HOLD tahminleri için: fiyat ±2% aralıkta kaldıysa doğru
                    correct = 1 if abs(change_pct) < 2 else 0

                conn.execute("""
                    UPDATE predictions
                    SET checked=1, correct=?, actual_change_pct=?
                    WHERE id=?
                """, (correct, round(change_pct, 2), pid))

                # Her indikatörün katkısını değerlendir
                indicator_signals = {
                    "rsi": r_sig,
                    "macd": m_sig,
                    "bollinger": b_sig,
                    "ema": e_sig,
                }
                for ind, sig in indicator_signals.items():
                    if sig != 0:  # Bu indikatör sinyal vermişti
                        ind_correct = 1 if sig == correct else 0
                        conn.execute("""
                            UPDATE weights
                            SET correct = correct + ?,
                                total   = total + 1,
                                updated_at = CURRENT_TIMESTAMP
                            WHERE indicator = ?
                        """, (ind_correct, ind))

                learned += 1
            except Exception as e:
                print(f"Öğrenme hatası {symbol}: {e}")
                continue

        conn.commit()

    if learned > 0:
        _update_weights()

    return learned


def _update_weights():
    """
    Başarı oranına göre ağırlıkları yeniden hesapla.
    Başarı oranı yüksek indikatörler daha fazla ağırlık alır.
    """
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute(
            "SELECT indicator, correct, total FROM weights WHERE total > 0"
        ).fetchall()

        if not rows:
            return

        # Her indikatörün başarı oranı
        accuracies = {}
        for ind, correct, total in rows:
            accuracies[ind] = correct / total if total > 0 else 0.5

        if not accuracies:
            return

        avg_accuracy = sum(accuracies.values()) / len(accuracies)

        for ind, acc in accuracies.items():
            # Ortalamaya göre normalleştir: ort. başarı → ağırlık 1.0
            if avg_accuracy > 0:
                ratio = acc / avg_accuracy
            else:
                ratio = 1.0

            # Mevcut ağırlığı %20 oranında yeni değere çek (yavaş öğrenme)
            current = conn.execute(
                "SELECT weight FROM weights WHERE indicator=?", (ind,)
            ).fetchone()[0]

            new_weight = current * 0.8 + ratio * 0.2
            new_weight = max(WEIGHT_MIN, min(WEIGHT_MAX, new_weight))

            conn.execute(
                "UPDATE weights SET weight=?, updated_at=CURRENT_TIMESTAMP WHERE indicator=?",
                (round(new_weight, 4), ind)
            )

        conn.commit()


def get_recent_predictions(limit: int = 20) -> list:
    """Son tahminleri döndür."""
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        rows = conn.execute("""
            SELECT symbol, date, price_at, action_en, score,
                   checked, correct, actual_change_pct
            FROM predictions
            ORDER BY created_at DESC
            LIMIT ?
        """, (limit,)).fetchall()
    return [
        {
            "symbol": r[0],
            "date": r[1],
            "price_at": r[2],
            "action_en": r[3],
            "score": r[4],
            "checked": bool(r[5]),
            "correct": r[6],
            "actual_change_pct": r[7],
        }
        for r in rows
    ]


def get_overall_accuracy() -> dict:
    """Genel doğruluk istatistikleri."""
    init_db()
    with sqlite3.connect(DB_PATH) as conn:
        total = conn.execute(
            "SELECT COUNT(*) FROM predictions WHERE checked=1"
        ).fetchone()[0]
        correct = conn.execute(
            "SELECT COUNT(*) FROM predictions WHERE checked=1 AND correct=1"
        ).fetchone()[0]
        pending = conn.execute(
            "SELECT COUNT(*) FROM predictions WHERE checked=0"
        ).fetchone()[0]
    accuracy = round(correct / total * 100, 1) if total > 0 else None
    return {
        "total_predictions": total,
        "correct": correct,
        "accuracy_pct": accuracy,
        "pending": pending,
    }
