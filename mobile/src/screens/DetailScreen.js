import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';

const ACTION_COLORS = {
  STRONG_BUY: '#00C853',
  BUY: '#69F0AE',
  HOLD: '#FFB300',
  SELL: '#FF6D00',
  STRONG_SELL: '#D50000',
};

export default function DetailScreen({ route, navigation }) {
  const { stock } = route.params;
  const actionColor = ACTION_COLORS[stock.action_en] || '#9E9E9E';
  const isPositive = stock.change_pct >= 0;

  return (
    <ScrollView style={styles.container}>
      {/* Başlık */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={styles.backText}>← Geri</Text>
        </TouchableOpacity>
        <Text style={styles.symbol}>{stock.symbol}</Text>
        <View style={[styles.badge, { backgroundColor: actionColor }]}>
          <Text style={styles.badgeText}>{stock.action}</Text>
        </View>
      </View>

      {/* Fiyat */}
      <View style={styles.priceSection}>
        <Text style={styles.price}>{stock.current_price?.toFixed(2)} ₺</Text>
        <Text style={[styles.change, { color: isPositive ? '#00C853' : '#D50000' }]}>
          {isPositive ? '+' : ''}{stock.change_pct?.toFixed(2)}%
        </Text>
      </View>

      {/* Hedef Fiyatlar */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>💰 İşlem Hedefleri</Text>
        <View style={styles.grid}>
          <View style={[styles.gridItem, { borderColor: '#00C853' }]}>
            <Text style={styles.gridLabel}>Alım Fiyatı</Text>
            <Text style={[styles.gridValue, { color: '#00C853' }]}>
              {stock.buy_at?.toFixed(2)} ₺
            </Text>
            <Text style={styles.gridNote}>Mevcut fiyatın %1.5 altı</Text>
          </View>
          <View style={[styles.gridItem, { borderColor: '#FF6D00' }]}>
            <Text style={styles.gridLabel}>Satış Hedefi</Text>
            <Text style={[styles.gridValue, { color: '#FF6D00' }]}>
              {stock.sell_target?.toFixed(2)} ₺
            </Text>
            <Text style={styles.gridNote}>%3 kâr hedefi</Text>
          </View>
        </View>
        <View style={[styles.stopLossBox]}>
          <Text style={styles.gridLabel}>⛔ Stop Loss</Text>
          <Text style={[styles.gridValue, { color: '#D50000' }]}>
            {stock.stop_loss?.toFixed(2)} ₺
          </Text>
          <Text style={styles.gridNote}>%3 zarar durdurucu — bu fiyata düşerse sat</Text>
        </View>
      </View>

      {/* Destek/Direnç */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📊 Destek & Direnç (20 Gün)</Text>
        <View style={styles.srRow}>
          <View style={styles.srItem}>
            <Text style={styles.srLabel}>Destek</Text>
            <Text style={[styles.srValue, { color: '#00C853' }]}>{stock.support?.toFixed(2)} ₺</Text>
          </View>
          <View style={styles.srDivider} />
          <View style={styles.srItem}>
            <Text style={styles.srLabel}>Direnç</Text>
            <Text style={[styles.srValue, { color: '#FF6D00' }]}>{stock.resistance?.toFixed(2)} ₺</Text>
          </View>
        </View>
      </View>

      {/* Teknik İndikatörler */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>🔬 Teknik İndikatörler</Text>
        <View style={styles.indicatorRow}>
          <Text style={styles.indicatorLabel}>RSI (14)</Text>
          <Text style={[styles.indicatorValue, {
            color: stock.rsi < 30 ? '#00C853' : stock.rsi > 70 ? '#D50000' : '#FFF'
          }]}>
            {stock.rsi?.toFixed(1)}
            {stock.rsi < 30 ? ' (Aşırı Satım)' : stock.rsi > 70 ? ' (Aşırı Alım)' : ''}
          </Text>
        </View>
        <View style={styles.indicatorRow}>
          <Text style={styles.indicatorLabel}>MACD</Text>
          <Text style={[styles.indicatorValue, { color: stock.macd > 0 ? '#00C853' : '#D50000' }]}>
            {stock.macd?.toFixed(4)}
          </Text>
        </View>
        <View style={styles.indicatorRow}>
          <Text style={styles.indicatorLabel}>Hacim</Text>
          <Text style={styles.indicatorValue}>
            {(stock.volume / 1000000).toFixed(2)}M
            {' '}
            <Text style={{ color: stock.volume_ratio > 1.5 ? '#00C853' : '#888' }}>
              (×{stock.volume_ratio?.toFixed(1)} ort.)
            </Text>
          </Text>
        </View>
      </View>

      {/* Sinyaller */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>📡 Sinyal Nedenleri</Text>
        {stock.signals?.map((s, i) => (
          <View key={i} style={styles.signalRow}>
            <Text style={styles.signalDot}>•</Text>
            <Text style={styles.signalText}>{s}</Text>
          </View>
        ))}
        <View style={styles.scoreRow}>
          <Text style={styles.scoreLabel}>Toplam Skor</Text>
          <Text style={[styles.scoreValue, { color: actionColor }]}>
            {stock.score > 0 ? '+' : ''}{stock.score}
          </Text>
        </View>
      </View>

      {/* Uyarı */}
      <View style={styles.warning}>
        <Text style={styles.warningText}>
          ⚠️ Bu uygulama yatırım tavsiyesi vermez. Teknik analiz geçmiş verilere dayanır,
          gelecekteki fiyatları garanti etmez. Yatırım kararlarınızı kendi araştırmanızla alın.
        </Text>
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D0D1A' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    paddingTop: 50,
  },
  backBtn: { padding: 4 },
  backText: { color: '#7C4DFF', fontSize: 16 },
  symbol: { color: '#FFF', fontSize: 22, fontWeight: 'bold' },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  badgeText: { color: '#000', fontSize: 12, fontWeight: 'bold' },
  priceSection: { alignItems: 'center', paddingVertical: 20 },
  price: { color: '#FFF', fontSize: 36, fontWeight: 'bold' },
  change: { fontSize: 18, marginTop: 4 },
  section: {
    margin: 16,
    backgroundColor: '#1E1E2E',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#2D2D3F',
  },
  sectionTitle: { color: '#FFF', fontSize: 15, fontWeight: 'bold', marginBottom: 12 },
  grid: { flexDirection: 'row', gap: 10 },
  gridItem: {
    flex: 1,
    backgroundColor: '#0D0D1A',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  gridLabel: { color: '#888', fontSize: 12 },
  gridValue: { fontSize: 18, fontWeight: 'bold', marginVertical: 4 },
  gridNote: { color: '#555', fontSize: 10, textAlign: 'center' },
  stopLossBox: {
    marginTop: 10,
    backgroundColor: '#1A0000',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#D50000',
    alignItems: 'center',
  },
  srRow: { flexDirection: 'row', alignItems: 'center' },
  srItem: { flex: 1, alignItems: 'center' },
  srLabel: { color: '#888', fontSize: 12, marginBottom: 4 },
  srValue: { fontSize: 20, fontWeight: 'bold' },
  srDivider: { width: 1, height: 40, backgroundColor: '#2D2D3F' },
  indicatorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#2D2D3F',
  },
  indicatorLabel: { color: '#888', fontSize: 14 },
  indicatorValue: { color: '#FFF', fontSize: 14, fontWeight: '600' },
  signalRow: { flexDirection: 'row', marginBottom: 6 },
  signalDot: { color: '#7C4DFF', marginRight: 8, fontSize: 16 },
  signalText: { color: '#CCC', fontSize: 14, flex: 1 },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#2D2D3F',
  },
  scoreLabel: { color: '#888', fontSize: 14 },
  scoreValue: { fontSize: 20, fontWeight: 'bold' },
  warning: {
    margin: 16,
    padding: 12,
    backgroundColor: '#1A1500',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FFB300',
  },
  warningText: { color: '#FFB300', fontSize: 12, lineHeight: 18 },
});
