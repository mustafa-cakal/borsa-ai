import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const ACTION_COLORS = {
  STRONG_BUY: '#00C853',
  BUY: '#69F0AE',
  HOLD: '#FFB300',
  SELL: '#FF6D00',
  STRONG_SELL: '#D50000',
};

const ACTION_LABELS = {
  STRONG_BUY: 'GÜÇLÜ AL',
  BUY: 'AL',
  HOLD: 'BEKLE',
  SELL: 'SAT',
  STRONG_SELL: 'GÜÇLÜ SAT',
};

export default function StockCard({ stock, onPress }) {
  const actionColor = ACTION_COLORS[stock.action_en] || '#9E9E9E';
  const isPositive = stock.change_pct >= 0;

  return (
    <TouchableOpacity style={styles.card} onPress={() => onPress(stock)}>
      <View style={styles.header}>
        <View>
          <Text style={styles.symbol}>{stock.symbol}</Text>
          <Text style={styles.price}>{stock.current_price?.toFixed(2)} ₺</Text>
        </View>
        <View style={styles.right}>
          <View style={[styles.badge, { backgroundColor: actionColor }]}>
            <Text style={styles.badgeText}>{ACTION_LABELS[stock.action_en]}</Text>
          </View>
          <Text style={[styles.change, { color: isPositive ? '#00C853' : '#D50000' }]}>
            {isPositive ? '+' : ''}{stock.change_pct?.toFixed(2)}%
          </Text>
        </View>
      </View>

      <View style={styles.targets}>
        <View style={styles.targetItem}>
          <Text style={styles.targetLabel}>Al Hedefi</Text>
          <Text style={[styles.targetValue, { color: '#00C853' }]}>
            {stock.buy_at?.toFixed(2)} ₺
          </Text>
        </View>
        <View style={styles.targetItem}>
          <Text style={styles.targetLabel}>Sat Hedefi</Text>
          <Text style={[styles.targetValue, { color: '#FF6D00' }]}>
            {stock.sell_target?.toFixed(2)} ₺
          </Text>
        </View>
        <View style={styles.targetItem}>
          <Text style={styles.targetLabel}>Stop Loss</Text>
          <Text style={[styles.targetValue, { color: '#D50000' }]}>
            {stock.stop_loss?.toFixed(2)} ₺
          </Text>
        </View>
        <View style={styles.targetItem}>
          <Text style={styles.targetLabel}>RSI</Text>
          <Text style={[styles.targetValue, {
            color: stock.rsi < 30 ? '#00C853' : stock.rsi > 70 ? '#D50000' : '#FFF'
          }]}>
            {stock.rsi?.toFixed(1)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1E1E2E',
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: '#2D2D3F',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  symbol: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: 'bold',
  },
  price: {
    color: '#CCC',
    fontSize: 15,
    marginTop: 2,
  },
  right: {
    alignItems: 'flex-end',
    gap: 4,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    color: '#000',
    fontSize: 11,
    fontWeight: 'bold',
  },
  change: {
    fontSize: 14,
    fontWeight: '600',
  },
  targets: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#2D2D3F',
    paddingTop: 10,
  },
  targetItem: {
    alignItems: 'center',
  },
  targetLabel: {
    color: '#888',
    fontSize: 10,
    marginBottom: 2,
  },
  targetValue: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
