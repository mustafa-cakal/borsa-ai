import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, ActivityIndicator,
  TouchableOpacity, RefreshControl,
} from 'react-native';
import axios from 'axios';
import { stockService } from '../services/api';
import api from '../services/api';

const INDICATOR_NAMES = {
  rsi: 'RSI (14)',
  macd: 'MACD',
  bollinger: 'Bollinger Bands',
  ema: 'EMA 20/50',
};

const ACTION_LABELS = {
  STRONG_BUY: 'GÜÇLÜ AL',
  BUY: 'AL',
  HOLD: 'BEKLE',
  SELL: 'SAT',
  STRONG_SELL: 'GÜÇLÜ SAT',
};

const ACTION_COLORS = {
  STRONG_BUY: '#00C853',
  BUY: '#69F0AE',
  HOLD: '#FFB300',
  SELL: '#FF6D00',
  STRONG_SELL: '#D50000',
};

function WeightBar({ weight }) {
  // Ağırlık 0.2-3.0 arasında, bar için 0-100% normalizasyon
  const pct = ((weight - 0.2) / (3.0 - 0.2)) * 100;
  const color = weight > 1.2 ? '#00C853' : weight < 0.8 ? '#D50000' : '#FFB300';
  return (
    <View style={styles.barBg}>
      <View style={[styles.barFill, { width: `${Math.max(2, pct)}%`, backgroundColor: color }]} />
    </View>
  );
}

export default function LearningScreen() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [triggering, setTriggering] = useState(false);
  const [error, setError] = useState(null);

  const load = async (isRefresh = false) => {
    try {
      if (!isRefresh) setLoading(true);
      setError(null);
      const res = await api.get('/api/learning/status');
      setStatus(res.data);
    } catch {
      setError('Sunucuya bağlanılamadı');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, []);

  const triggerLearn = async () => {
    try {
      setTriggering(true);
      await api.post('/api/learn');
      setTimeout(() => { load(true); setTriggering(false); }, 3000);
    } catch {
      setTriggering(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#7C4DFF" />
        <Text style={styles.loadingText}>AI durumu yükleniyor...</Text>
      </View>
    );
  }

  const overall = status?.overall || {};
  const weights = status?.weights || [];
  const recent = status?.recent_predictions || [];

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor="#7C4DFF" />}
    >
      {/* Başlık */}
      <View style={styles.header}>
        <Text style={styles.title}>🧠 AI Öğrenme Durumu</Text>
        <TouchableOpacity
          style={[styles.learnBtn, triggering && { opacity: 0.5 }]}
          onPress={triggerLearn}
          disabled={triggering}
        >
          <Text style={styles.learnBtnText}>
            {triggering ? '⏳ Öğreniyor...' : '▶ Öğren'}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.desc}>
        AI her gün 3+ günlük tahminlerini gerçek fiyatlarla karşılaştırır ve
        hangi indikatörün daha isabetli olduğunu öğrenir. Başarılı indikatörler
        daha yüksek ağırlık alır.
      </Text>

      {error ? (
        <Text style={styles.error}>{error}</Text>
      ) : (
        <>
          {/* Genel Doğruluk */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📈 Genel Başarı</Text>
            <View style={styles.statsRow}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{overall.total_predictions ?? 0}</Text>
                <Text style={styles.statLabel}>Toplam Tahmin</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#00C853' }]}>
                  {overall.correct ?? 0}
                </Text>
                <Text style={styles.statLabel}>Doğru</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#7C4DFF' }]}>
                  {overall.accuracy_pct != null ? `%${overall.accuracy_pct}` : '—'}
                </Text>
                <Text style={styles.statLabel}>İsabet</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: '#FFB300' }]}>
                  {overall.pending ?? 0}
                </Text>
                <Text style={styles.statLabel}>Bekleyen</Text>
              </View>
            </View>
          </View>

          {/* İndikatör Ağırlıkları */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>⚖️ İndikatör Ağırlıkları</Text>
            <Text style={styles.sectionSub}>
              Başarılı indikatör daha yüksek ağırlık alır (1.0 = başlangıç)
            </Text>
            {weights.map(w => (
              <View key={w.indicator} style={styles.weightRow}>
                <View style={styles.weightInfo}>
                  <Text style={styles.weightName}>{INDICATOR_NAMES[w.indicator] || w.indicator}</Text>
                  <Text style={styles.weightValue}>
                    {w.weight.toFixed(3)}
                    {w.accuracy_pct != null && (
                      <Text style={styles.weightAcc}> · %{w.accuracy_pct} isabet</Text>
                    )}
                    {w.total === 0 && (
                      <Text style={styles.weightPending}> · henüz veri yok</Text>
                    )}
                  </Text>
                </View>
                <WeightBar weight={w.weight} />
              </View>
            ))}
          </View>

          {/* Son Tahminler */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>📋 Son Tahminler</Text>
            {recent.length === 0 ? (
              <Text style={styles.sectionSub}>Henüz tahmin yok. BIST30 listesini yüklediğinizde tahminler kaydedilir.</Text>
            ) : (
              recent.map((p, i) => (
                <View key={i} style={styles.predRow}>
                  <View style={styles.predLeft}>
                    <Text style={styles.predSymbol}>{p.symbol}</Text>
                    <Text style={styles.predDate}>{p.date}</Text>
                  </View>
                  <View style={styles.predMid}>
                    <Text style={[styles.predAction, { color: ACTION_COLORS[p.action_en] || '#FFF' }]}>
                      {ACTION_LABELS[p.action_en] || p.action_en}
                    </Text>
                    <Text style={styles.predPrice}>{p.price_at?.toFixed(2)} ₺</Text>
                  </View>
                  <View style={styles.predRight}>
                    {p.checked ? (
                      <>
                        <Text style={[styles.predResult, { color: p.correct ? '#00C853' : '#D50000' }]}>
                          {p.correct ? '✓ Doğru' : '✗ Yanlış'}
                        </Text>
                        <Text style={[styles.predChange, {
                          color: p.actual_change_pct > 0 ? '#00C853' : '#D50000'
                        }]}>
                          {p.actual_change_pct > 0 ? '+' : ''}{p.actual_change_pct?.toFixed(2)}%
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.predPending}>⏳ Bekliyor</Text>
                    )}
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={{ height: 40 }} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D1A' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 50,
  },
  title: { color: '#FFF', fontSize: 20, fontWeight: 'bold' },
  learnBtn: {
    backgroundColor: '#7C4DFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  learnBtnText: { color: '#FFF', fontSize: 13, fontWeight: 'bold' },
  desc: {
    color: '#666',
    fontSize: 12,
    lineHeight: 18,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  section: {
    margin: 16,
    marginBottom: 0,
    backgroundColor: '#1E1E2E',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2D2D3F',
  },
  sectionTitle: { color: '#FFF', fontSize: 14, fontWeight: 'bold', marginBottom: 4 },
  sectionSub: { color: '#666', fontSize: 11, marginBottom: 12 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  statBox: { alignItems: 'center', flex: 1 },
  statValue: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
  statLabel: { color: '#666', fontSize: 10, marginTop: 2 },
  weightRow: { marginBottom: 14 },
  weightInfo: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  weightName: { color: '#CCC', fontSize: 13 },
  weightValue: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  weightAcc: { color: '#888', fontSize: 11 },
  weightPending: { color: '#555', fontSize: 11 },
  barBg: {
    height: 6,
    backgroundColor: '#0D0D1A',
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: { height: 6, borderRadius: 3 },
  predRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D3F',
  },
  predLeft: { flex: 1 },
  predSymbol: { color: '#FFF', fontSize: 14, fontWeight: 'bold' },
  predDate: { color: '#666', fontSize: 11 },
  predMid: { flex: 1, alignItems: 'center' },
  predAction: { fontSize: 12, fontWeight: 'bold' },
  predPrice: { color: '#888', fontSize: 11 },
  predRight: { flex: 1, alignItems: 'flex-end' },
  predResult: { fontSize: 13, fontWeight: 'bold' },
  predChange: { fontSize: 11 },
  predPending: { color: '#666', fontSize: 12 },
  loadingText: { color: '#FFF', marginTop: 12 },
  error: { color: '#FF5252', textAlign: 'center', margin: 20 },
});
