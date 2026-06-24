from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
import yfinance as yf
import pandas as pd
import pandas_ta as ta
import numpy as np
from datetime import datetime, timedelta
from typing import Optional
from pathlib import Path
from contextlib import asynccontextmanager
from apscheduler.schedulers.asyncio import AsyncIOScheduler
import asyncio
import logging
import learning

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler(timezone="Europe/Istanbul")


async def daily_scan_and_learn():
    """Her gün 09:00'da tüm BIST30'u tara ve öğren."""
    logger.info("Günlük tarama başladı...")
    weights = learning.get_weights()
    for symbol in BIST30:
        try:
            analyze_stock(symbol, weights)
            await asyncio.sleep(0.3)
        except Exception as e:
            logger.error(f"{symbol} tarama hatası: {e}")
    count = learning.check_and_learn(get_current_price)
    logger.info(f"Günlük tarama bitti. {count} tahmin değerlendirildi.")


@asynccontextmanager
async def lifespan(app: FastAPI):
    learning.init_db()
    # Her gün 09:05'te (Türkiye saati) tara ve öğren
    scheduler.add_job(daily_scan_and_learn, "cron", hour=9, minute=5, id="daily_scan")
    scheduler.start()
    logger.info("Zamanlayıcı başlatıldı — her gün 09:05'te otomatik tarama yapılacak.")
    yield
    scheduler.shutdown()

app = FastAPI(title="Borsa AI API", version="2.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

STATIC_DIR = Path(__file__).parent / "static"
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

@app.get("/")
async def serve_index():
    return FileResponse(STATIC_DIR / "index.html")

# BIST 30 hisseleri
BIST30 = [
    "AKBNK", "ARCLK", "ASELS", "BIMAS", "DOHOL",
    "EKGYO", "EREGL", "FROTO", "GARAN", "GUBRF",
    "HALKB", "ISCTR", "KCHOL", "KOZAA", "KOZAL",
    "KRDMD", "MGROS", "PGSUS", "SAHOL", "SASA",
    "SISE", "SKBNK", "TAVHL", "TCELL", "THYAO",
    "TKFEN", "TSKB", "TTKOM", "TUPRS", "VAKBN"
]


def get_current_price(symbol: str) -> Optional[float]:
    """Tek hissenin güncel fiyatını çek (öğrenme için)."""
    try:
        df = yf.download(f"{symbol}.IS", period="5d", interval="1d",
                         progress=False, auto_adjust=True)
        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)
        df = df.dropna(subset=["Close"])
        if df.empty:
            return None
        return float(df["Close"].iloc[-1])
    except Exception:
        return None


def get_signal(row: pd.Series, weights: dict) -> dict:
    """
    Teknik indikatörlere göre al/sat sinyali üret.
    Her indikatörün katkısı öğrenilmiş ağırlıkla çarpılır.
    """
    score = 0.0
    signals = []

    # Her indikatörün ham sinyali (+1 al, -1 sat, 0 nötr)
    rsi_raw = 0
    macd_raw = 0
    bb_raw = 0
    ema_raw = 0

    rsi = row.get("RSI_14")
    if pd.notna(rsi):
        if rsi < 30:
            signals.append(f"RSI aşırı satım ({rsi:.1f}) → Al")
            rsi_raw = 1
            score += 2 * weights.get("rsi", 1.0)
        elif rsi < 45:
            signals.append(f"RSI düşük ({rsi:.1f}) → Al")
            rsi_raw = 1
            score += 1 * weights.get("rsi", 1.0)
        elif rsi > 70:
            signals.append(f"RSI aşırı alım ({rsi:.1f}) → Sat")
            rsi_raw = -1
            score -= 2 * weights.get("rsi", 1.0)
        elif rsi > 55:
            signals.append(f"RSI yüksek ({rsi:.1f}) → Sat")
            rsi_raw = -1
            score -= 1 * weights.get("rsi", 1.0)

    macd = row.get("MACD_12_26_9")
    macd_signal = row.get("MACDs_12_26_9")
    if pd.notna(macd) and pd.notna(macd_signal):
        if macd > macd_signal:
            signals.append("MACD pozitif kesişim → Al")
            macd_raw = 1
            score += 1 * weights.get("macd", 1.0)
        else:
            signals.append("MACD negatif kesişim → Sat")
            macd_raw = -1
            score -= 1 * weights.get("macd", 1.0)

    close = row.get("Close")
    bb_lower = row.get("BBL_20_2.0")
    bb_upper = row.get("BBU_20_2.0")
    if pd.notna(close) and pd.notna(bb_lower) and pd.notna(bb_upper):
        if close <= bb_lower:
            signals.append("Bollinger alt bandına dokundu → Al")
            bb_raw = 1
            score += 2 * weights.get("bollinger", 1.0)
        elif close >= bb_upper:
            signals.append("Bollinger üst bandına dokundu → Sat")
            bb_raw = -1
            score -= 2 * weights.get("bollinger", 1.0)

    ema20 = row.get("EMA_20")
    ema50 = row.get("EMA_50")
    if pd.notna(ema20) and pd.notna(ema50):
        if ema20 > ema50:
            signals.append("EMA20 > EMA50 → Yükseliş trendi (Al)")
            ema_raw = 1
            score += 1 * weights.get("ema", 1.0)
        else:
            signals.append("EMA20 < EMA50 → Düşüş trendi (Sat)")
            ema_raw = -1
            score -= 1 * weights.get("ema", 1.0)

    score = round(score, 2)

    if score >= 3:
        action, action_en = "GÜÇLÜ AL", "STRONG_BUY"
    elif score >= 1:
        action, action_en = "AL", "BUY"
    elif score <= -3:
        action, action_en = "GÜÇLÜ SAT", "STRONG_SELL"
    elif score <= -1:
        action, action_en = "SAT", "SELL"
    else:
        action, action_en = "BEKLE", "HOLD"

    return {
        "action": action,
        "action_en": action_en,
        "score": score,
        "signals": signals,
        "rsi": round(float(rsi), 2) if pd.notna(rsi) else None,
        "macd": round(float(macd), 4) if pd.notna(macd) else None,
        "_rsi_raw": rsi_raw,
        "_macd_raw": macd_raw,
        "_bb_raw": bb_raw,
        "_ema_raw": ema_raw,
    }


def calculate_targets(df: pd.DataFrame) -> dict:
    close = float(df["Close"].iloc[-1])
    recent = df.tail(20)
    support = float(recent["Low"].min())
    resistance = float(recent["High"].max())
    buy_target = round(close * 0.985, 2)
    sell_target = round(close * 1.03, 2)
    stop_loss = round(close * 0.97, 2)
    return {
        "current_price": round(close, 2),
        "buy_at": buy_target,
        "sell_target": sell_target,
        "stop_loss": stop_loss,
        "support": round(support, 2),
        "resistance": round(resistance, 2),
    }


def analyze_stock(symbol: str, weights: Optional[dict] = None) -> Optional[dict]:
    if weights is None:
        weights = learning.get_weights()

    ticker_symbol = f"{symbol}.IS"
    try:
        df = yf.download(ticker_symbol, period="3mo", interval="1d",
                         progress=False, auto_adjust=True)
        if df.empty or len(df) < 30:
            return None

        if isinstance(df.columns, pd.MultiIndex):
            df.columns = df.columns.get_level_values(0)

        df = df.dropna(subset=["Close"])

        df.ta.rsi(length=14, append=True)
        df.ta.macd(append=True)
        df.ta.bbands(length=20, append=True)
        df.ta.ema(length=20, append=True)
        df.ta.ema(length=50, append=True)

        last = df.iloc[-1]
        signal_data = get_signal(last, weights)
        target_data = calculate_targets(df)

        prev_close = float(df["Close"].iloc[-2]) if len(df) > 1 else target_data["current_price"]
        change_pct = ((target_data["current_price"] - prev_close) / prev_close) * 100

        volume = int(df["Volume"].iloc[-1]) if "Volume" in df.columns else 0
        avg_volume = int(df["Volume"].tail(20).mean()) if "Volume" in df.columns else 0

        # Tahmini veritabanına kaydet (günde bir kez)
        learning.save_prediction(
            symbol=symbol,
            price=target_data["current_price"],
            action_en=signal_data["action_en"],
            score=int(signal_data["score"]),
            rsi_sig=signal_data["_rsi_raw"],
            macd_sig=signal_data["_macd_raw"],
            bb_sig=signal_data["_bb_raw"],
            ema_sig=signal_data["_ema_raw"],
        )

        # İç alanları temizle
        for k in ["_rsi_raw", "_macd_raw", "_bb_raw", "_ema_raw"]:
            signal_data.pop(k, None)

        return {
            "symbol": symbol,
            "name": symbol,
            **target_data,
            **signal_data,
            "change_pct": round(change_pct, 2),
            "volume": volume,
            "avg_volume": avg_volume,
            "volume_ratio": round(volume / avg_volume, 2) if avg_volume > 0 else 1.0,
            "updated_at": datetime.now().isoformat(),
        }
    except Exception as e:
        print(f"{symbol} hatası: {e}")
        return None


async def _run_learn():
    """Arka planda öğrenme döngüsü çalıştır."""
    count = learning.check_and_learn(get_current_price)
    print(f"Öğrenme tamamlandı: {count} tahmin değerlendirildi")


# ── API Endpoint'leri ──────────────────────────────────────────────────────────

@app.get("/api/stocks")
async def get_all_stocks():
    weights = learning.get_weights()
    results = []
    for symbol in BIST30:
        data = analyze_stock(symbol, weights)
        if data:
            results.append(data)
        await asyncio.sleep(0.1)
    results.sort(key=lambda x: x["score"], reverse=True)
    return {
        "stocks": results,
        "count": len(results),
        "updated_at": datetime.now().isoformat(),
        "weights_used": weights,
    }


@app.get("/api/stocks/{symbol}")
async def get_stock(symbol: str):
    weights = learning.get_weights()
    data = analyze_stock(symbol.upper(), weights)
    if not data:
        raise HTTPException(status_code=404, detail=f"{symbol} bulunamadı")
    return data


@app.get("/api/signals/buy")
async def get_buy_signals():
    weights = learning.get_weights()
    results = []
    for symbol in BIST30:
        data = analyze_stock(symbol, weights)
        if data and data["action_en"] in ("BUY", "STRONG_BUY"):
            results.append(data)
        await asyncio.sleep(0.1)
    results.sort(key=lambda x: x["score"], reverse=True)
    return {"stocks": results, "count": len(results)}


@app.get("/api/signals/sell")
async def get_sell_signals():
    weights = learning.get_weights()
    results = []
    for symbol in BIST30:
        data = analyze_stock(symbol, weights)
        if data and data["action_en"] in ("SELL", "STRONG_SELL"):
            results.append(data)
        await asyncio.sleep(0.1)
    results.sort(key=lambda x: x["score"])
    return {"stocks": results, "count": len(results)}


@app.get("/api/top-opportunities")
async def get_top_opportunities():
    weights = learning.get_weights()
    results = []
    for symbol in BIST30:
        data = analyze_stock(symbol, weights)
        if data:
            results.append(data)
        await asyncio.sleep(0.1)
    results.sort(key=lambda x: x["score"], reverse=True)
    return {"stocks": results[:5], "count": 5}


# ── Öğrenme endpoint'leri ──────────────────────────────────────────────────────

@app.post("/api/learn")
async def trigger_learning(background_tasks: BackgroundTasks):
    """
    Geçmiş tahminleri değerlendir ve ağırlıkları güncelle.
    Günlük bir kez çağrılması önerilir (otomatik ya da manuel).
    """
    background_tasks.add_task(_run_learn)
    return {"message": "Öğrenme döngüsü başlatıldı (arka planda çalışıyor)"}


@app.get("/api/learning/status")
async def get_learning_status():
    """AI'ın öğrenme durumunu ve indikatör ağırlıklarını döndür."""
    return {
        "overall": learning.get_overall_accuracy(),
        "weights": learning.get_weight_stats(),
        "recent_predictions": learning.get_recent_predictions(10),
    }


@app.get("/api/learning/predictions")
async def get_predictions():
    """Son 50 tahmini listele."""
    return {"predictions": learning.get_recent_predictions(50)}


@app.get("/health")
async def health():
    return {"status": "ok", "time": datetime.now().isoformat(), "scheduler": scheduler.running}


@app.get("/api/scheduler/status")
async def scheduler_status():
    jobs = [{"id": j.id, "next_run": str(j.next_run_time)} for j in scheduler.get_jobs()]
    return {"running": scheduler.running, "jobs": jobs}


# Başlangıçta öğrenme DB'sini hazırla
learning.init_db()
