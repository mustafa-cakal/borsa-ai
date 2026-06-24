import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, ActivityIndicator,
  RefreshControl, TouchableOpacity, TextInput, StatusBar,
} from 'react-native';
import StockCard from '../components/StockCard';
import { stockService } from '../services/api';

const FILTERS = ['TÜMÜ', 'AL', 'BEKLE', 'SAT'];

export default function HomeScreen({ navigation }) {
  const [stocks, setStocks] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('TÜMÜ');
  const [search, setSearch] = useState('');
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);

  const loadStocks = async (isRefresh = false) => {
    try {
      if (!isRefresh) setLoading(true);
      setError(null);
      const res = await stockService.getAllStocks();
      setStocks(res.data.stocks);
      setLastUpdate(new Date());
    } catch (e) {
      setError('Sunucuya bağlanılamadı. Backend çalışıyor mu?');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadStocks();
    const interval = setInterval(() => loadStocks(true), 5 * 60 * 1000); // 5 dakikada bir
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let result = stocks;
    if (filter !== 'TÜMÜ') {
      result = result.filter(s => {
        if (filter === 'AL') return s.action_en === 'BUY' || s.action_en === 'STRONG_BUY';
        if (filter === 'SAT') return s.action_en === 'SELL' || s.action_en === 'STRONG_SELL';
        if (filter === 'BEKLE') return s.action_en === 'HOLD';
        return true;
      });
    }
    if (search) {
      result = result.filter(s => s.symbol.includes(search.toUpperCase()));
    }
    setFiltered(result);
  }, [stocks, filter, search]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadStocks(true);
  }, []);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#7C4DFF" />
        <Text style={styles.loadingText}>BIST30 analiz ediliyor...</Text>
        <Text style={styles.loadingSubText}>Bu işlem ~30-60 saniye sürebilir</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0D0D1A" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Borsa AI</Text>
          {lastUpdate && (
            <Text style={styles.subtitle}>
              {lastUpdate.toLocaleTimeString('tr-TR')} güncellendi
            </Text>
          )}
        </View>
        <TouchableOpacity
          style={styles.opportunityBtn}
          onPress={() => navigation.navigate('Opportunities')}
        >
          <Text style={styles.opportunityBtnText}>🔥 Fırsatlar</Text>
        </TouchableOpacity>
      </View>

      {/* Arama */}
      <TextInput
        style={styles.search}
        placeholder="Hisse ara... (GARAN, THYAO...)"
        placeholderTextColor="#555"
        value={search}
        onChangeText={setSearch}
        autoCapitalize="characters"
      />

      {/* Filtre */}
      <View style={styles.filters}>
        {FILTERS.map(f => (
          <TouchableOpacity
            key={f}
            style={[styles.filterBtn, filter === f && styles.filterBtnActive]}
            onPress={() => setFilter(f)}
          >
            <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>
              {f}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => loadStocks()}>
            <Text style={styles.retryText}>Tekrar Dene</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.symbol}
          renderItem={({ item }) => (
            <StockCard
              stock={item}
              onPress={stock => navigation.navigate('Detail', { stock })}
            />
          )}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#7C4DFF" />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyText}>Hisse bulunamadı</Text>
            </View>
          }
          contentContainerStyle={{ paddingBottom: 20 }}
        />
      )}
    </View>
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
    backgroundColor: '#0D0D1A',
  },
  title: { color: '#FFF', fontSize: 24, fontWeight: 'bold' },
  subtitle: { color: '#666', fontSize: 12, marginTop: 2 },
  opportunityBtn: {
    backgroundColor: '#7C4DFF',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  opportunityBtnText: { color: '#FFF', fontSize: 13, fontWeight: '600' },
  search: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: '#1E1E2E',
    borderRadius: 10,
    padding: 12,
    color: '#FFF',
    fontSize: 14,
    borderWidth: 1,
    borderColor: '#2D2D3F',
  },
  filters: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 8,
  },
  filterBtn: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#1E1E2E',
    borderWidth: 1,
    borderColor: '#2D2D3F',
  },
  filterBtnActive: { backgroundColor: '#7C4DFF', borderColor: '#7C4DFF' },
  filterText: { color: '#888', fontSize: 13 },
  filterTextActive: { color: '#FFF', fontWeight: 'bold' },
  loadingText: { color: '#FFF', marginTop: 16, fontSize: 16 },
  loadingSubText: { color: '#666', fontSize: 13 },
  errorText: { color: '#FF5252', fontSize: 15, textAlign: 'center', paddingHorizontal: 32 },
  retryBtn: {
    backgroundColor: '#7C4DFF',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 20,
  },
  retryText: { color: '#FFF', fontWeight: 'bold' },
  emptyText: { color: '#666', fontSize: 15 },
});
