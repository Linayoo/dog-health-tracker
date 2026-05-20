import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Alert,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api, Dog } from '../api/client';
import type { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'Dogs'>;

export default function DogsScreen({ navigation }: Props) {
  const [dogs, setDogs] = useState<Dog[]>([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listDogs();
      setDogs(data);
    } catch (e: any) {
      Alert.alert('Error loading dogs', e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={dogs}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>No dogs yet 🐶</Text>
            <Text style={styles.emptySubtext}>Add your first one to get started</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.card}
            onPress={() =>
              navigation.navigate('DogDetail', { dogId: item.id, dogName: item.name })
            }
          >
            <Text style={styles.dogName}>{item.name}</Text>
            {item.breed && <Text style={styles.dogMeta}>{item.breed}</Text>}
            {item.age_years && (
              <Text style={styles.dogMeta}>
                {item.age_years} years • {item.weight_kg}kg
              </Text>
            )}
          </TouchableOpacity>
        )}
      />
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('AddDog')}
      >
        <Text style={styles.fabText}>+ Add Dog</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f7f7f9' },
  card: {
    backgroundColor: '#fff',
    padding: 16,
    margin: 8,
    marginHorizontal: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  dogName: { fontSize: 20, fontWeight: '600', marginBottom: 4 },
  dogMeta: { fontSize: 14, color: '#666' },
  empty: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '500', marginBottom: 4 },
  emptySubtext: { color: '#888' },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    backgroundColor: '#4a6cf7',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 28,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  fabText: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
