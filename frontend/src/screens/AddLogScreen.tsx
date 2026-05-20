import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ScrollView,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { api, FoodEntry, Prediction } from '../api/client';
import type { RootStackParamList } from '../../App';

type Props = NativeStackScreenProps<RootStackParamList, 'AddLog'>;

type PhotoDateSource = 'camera' | 'exif' | 'manual';

// EXIF date strings look like "2026:02:12 14:30:00"
function parseExifDate(raw: string): Date | null {
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return null;
  return new Date(
    parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]),
    parseInt(m[4]), parseInt(m[5]), parseInt(m[6])
  );
}

function formatDisplayDate(d: Date): string {
  return d.toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// Produce "YYYY-MM-DDTHH:mm:ss" for backend
function toISOLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export default function AddLogScreen({ navigation, route }: Props) {
  const { dogId } = route.params;

  const [foods, setFoods] = useState<FoodEntry[]>([{ name: '' }]);
  const [notes, setNotes] = useState('');
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [prediction, setPrediction] = useState<Prediction | null>(null);
  const [scoreOverride, setScoreOverride] = useState<number | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [saving, setSaving] = useState(false);

  const [photoDate, setPhotoDate] = useState<Date | null>(null);
  const [photoDateSource, setPhotoDateSource] = useState<PhotoDateSource | null>(null);
  const [exifGps, setExifGps] = useState<{ lat: number; lon: number } | null>(null);

  // Date-edit modal state
  const [showDateModal, setShowDateModal] = useState(false);
  const [dateInput, setDateInput] = useState('');
  const [dateInputError, setDateInputError] = useState('');

  const updateFood = (idx: number, field: keyof FoodEntry, value: string) => {
    const next = [...foods];
    next[idx] = { ...next[idx], [field]: value };
    setFoods(next);
  };

  const addFoodRow = () => setFoods([...foods, { name: '' }]);
  const removeFoodRow = (idx: number) => setFoods(foods.filter((_, i) => i !== idx));

  const openDateModal = () => {
    const d = photoDate ?? new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    setDateInput(
      `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    );
    setDateInputError('');
    setShowDateModal(true);
  };

  const confirmDateEdit = () => {
    // Accept "YYYY-MM-DD HH:MM" or "YYYY-MM-DD"
    const m = dateInput.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:\s+(\d{2}):(\d{2}))?$/);
    if (!m) {
      setDateInputError('Use format: YYYY-MM-DD HH:MM');
      return;
    }
    const d = new Date(
      parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3]),
      m[4] ? parseInt(m[4]) : 12, m[5] ? parseInt(m[5]) : 0
    );
    if (isNaN(d.getTime())) {
      setDateInputError('Invalid date');
      return;
    }
    setPhotoDate(d);
    setPhotoDateSource('manual');
    setShowDateModal(false);
  };

  const pickImage = async (fromCamera: boolean) => {
    const perm = fromCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();

    if (!perm.granted) {
      Alert.alert('Permission denied');
      return;
    }

    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.7 })
      : await ImagePicker.launchImageLibraryAsync({ quality: 0.7, exif: true });

    if (result.canceled) return;
    const asset = result.assets[0];
    setImageUri(asset.uri);
    setPrediction(null);
    setScoreOverride(null);

    if (fromCamera) {
      setPhotoDate(new Date());
      setPhotoDateSource('camera');
      setExifGps(null);
    } else {
      // Try to read EXIF date + GPS
      const exif = (asset as any).exif as Record<string, any> | undefined;
      const rawDate = exif?.DateTimeOriginal ?? exif?.DateTime;
      const parsed = rawDate ? parseExifDate(String(rawDate)) : null;

      if (parsed) {
        setPhotoDate(parsed);
        setPhotoDateSource('exif');
      } else {
        setPhotoDate(null);
        setPhotoDateSource(null);
      }

      // GPS: expo-image-picker returns decimal degrees; ref indicates sign
      if (exif?.GPSLatitude != null && exif?.GPSLongitude != null) {
        const lat = Math.abs(exif.GPSLatitude) * (exif.GPSLatitudeRef === 'S' ? -1 : 1);
        const lon = Math.abs(exif.GPSLongitude) * (exif.GPSLongitudeRef === 'W' ? -1 : 1);
        setExifGps({ lat, lon });
      } else {
        setExifGps(null);
      }

      // Prompt for date if EXIF was missing
      if (!parsed) {
        Alert.alert(
          'When was this photo taken?',
          'No date found in photo metadata.',
          [
            { text: 'Use today', onPress: () => { setPhotoDate(new Date()); setPhotoDateSource('manual'); } },
            { text: 'Enter date', onPress: openDateModal },
          ]
        );
      }
    }

    // Auto-predict
    setPredicting(true);
    try {
      const pred = await api.predictStool(asset.uri);
      setPrediction(pred);
      setScoreOverride(pred.consistency_score);
    } catch (e: any) {
      Alert.alert('Prediction failed', e.message);
    } finally {
      setPredicting(false);
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      let lat: number | undefined = exifGps?.lat;
      let lon: number | undefined = exifGps?.lon;

      // Fall back to current location if no EXIF GPS
      if (lat == null || lon == null) {
        try {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (perm.granted) {
            const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
            lat = loc.coords.latitude;
            lon = loc.coords.longitude;
          }
        } catch {
          // Silently continue without location
        }
      }

      await api.createLog({
        dog_id: dogId,
        foods: foods.filter((f) => f.name.trim()),
        notes: notes.trim() || undefined,
        stool_consistency_score: scoreOverride ?? prediction?.consistency_score,
        stool_color: prediction?.color,
        latitude: lat,
        longitude: lon,
        logged_at: photoDate ? toISOLocal(photoDate) : undefined,
        photo_date_source: photoDateSource ?? undefined,
      });
      navigation.goBack();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setSaving(false);
    }
  };

  const sourceLabel: Record<PhotoDateSource, string> = {
    camera: 'Live photo',
    exif: 'From EXIF',
    manual: 'Entered manually',
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 40 }}>
        {/* Stool image + prediction */}
        <Text style={styles.section}>Stool Photo</Text>
        <View style={styles.imageRow}>
          <TouchableOpacity style={styles.btnSmall} onPress={() => pickImage(true)}>
            <Text style={styles.btnSmallText}>📷 Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSmall} onPress={() => pickImage(false)}>
            <Text style={styles.btnSmallText}>🖼 Gallery</Text>
          </TouchableOpacity>
        </View>

        {imageUri && <Image source={{ uri: imageUri }} style={styles.preview} />}

        {/* Photo date badge */}
        {imageUri && (
          <View style={styles.dateBadge}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dateBadgeText}>
                {photoDate ? formatDisplayDate(photoDate) : 'Unknown date'}
              </Text>
              {photoDateSource && (
                <Text style={styles.dateBadgeSource}>{sourceLabel[photoDateSource]}</Text>
              )}
            </View>
            <TouchableOpacity onPress={openDateModal} style={styles.editDateBtn}>
              <Text style={styles.editDateText}>Edit</Text>
            </TouchableOpacity>
          </View>
        )}

        {predicting && (
          <View style={styles.predictBox}>
            <ActivityIndicator />
            <Text style={{ marginLeft: 8 }}>Analyzing...</Text>
          </View>
        )}

        {prediction && (
          <View style={styles.predictBox}>
            <Text style={styles.predictTitle}>
              Score {scoreOverride ?? prediction.consistency_score}/7 • {prediction.color}
            </Text>
            <Text style={styles.predictConf}>
              Confidence: {Math.round(prediction.confidence * 100)}%
            </Text>
            {prediction.notes && (
              <Text style={styles.predictNotes}>{prediction.notes}</Text>
            )}
          </View>
        )}

        {imageUri && (
          <View style={styles.scorePicker}>
            <Text style={styles.scorePickerLabel}>
              Correct score:{' '}
              <Text style={styles.scorePickerHint}>1 firm → 7 liquid</Text>
            </Text>
            <View style={styles.scoreButtons}>
              {[1, 2, 3, 4, 5, 6, 7].map((n) => {
                const selected = (scoreOverride ?? prediction?.consistency_score) === n;
                return (
                  <TouchableOpacity
                    key={n}
                    style={[styles.scoreBtn, selected && styles.scoreBtnSelected]}
                    onPress={() => setScoreOverride(n)}
                  >
                    <Text style={[styles.scoreBtnText, selected && styles.scoreBtnTextSelected]}>
                      {n}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        )}

        {/* Food */}
        <Text style={styles.section}>Food</Text>
        {foods.map((food, idx) => (
          <View key={idx} style={styles.foodRow}>
            <TextInput
              style={[styles.input, { flex: 2 }]}
              placeholder="Food name"
              value={food.name}
              onChangeText={(v) => updateFood(idx, 'name', v)}
            />
            <TextInput
              style={[styles.input, { flex: 1, marginLeft: 8 }]}
              placeholder="Amount"
              value={food.amount ?? ''}
              onChangeText={(v) => updateFood(idx, 'amount', v)}
            />
            {foods.length > 1 && (
              <TouchableOpacity onPress={() => removeFoodRow(idx)} style={styles.removeBtn}>
                <Text style={{ fontSize: 18, color: '#c33' }}>×</Text>
              </TouchableOpacity>
            )}
          </View>
        ))}
        <TouchableOpacity onPress={addFoodRow}>
          <Text style={styles.addLink}>+ Add another food</Text>
        </TouchableOpacity>

        {/* Notes */}
        <Text style={styles.section}>Notes</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          placeholder="Any symptoms, behavior changes..."
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        <TouchableOpacity
          style={[styles.btn, saving && { opacity: 0.5 }]}
          onPress={save}
          disabled={saving}
        >
          <Text style={styles.btnText}>{saving ? 'Saving...' : 'Save Log'}</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Date edit modal */}
      <Modal visible={showDateModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>When was this photo taken?</Text>
            <Text style={styles.modalHint}>Format: YYYY-MM-DD HH:MM</Text>
            <TextInput
              style={[styles.input, styles.modalInput]}
              value={dateInput}
              onChangeText={(v) => { setDateInput(v); setDateInputError(''); }}
              placeholder="2026-02-12 14:30"
              keyboardType="numbers-and-punctuation"
              autoFocus
            />
            {dateInputError ? (
              <Text style={styles.modalError}>{dateInputError}</Text>
            ) : null}
            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => setShowDateModal(false)}
              >
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnConfirm]}
                onPress={confirmDateEdit}
              >
                <Text style={styles.modalBtnConfirmText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#f7f7f9' },
  section: { fontSize: 16, fontWeight: '600', marginTop: 20, marginBottom: 8 },
  input: {
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 8,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  imageRow: { flexDirection: 'row', gap: 8 },
  btnSmall: {
    flex: 1,
    backgroundColor: '#fff',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  btnSmallText: { fontSize: 15, fontWeight: '500' },
  preview: { width: '100%', height: 200, marginTop: 12, borderRadius: 8 },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    padding: 10,
    backgroundColor: '#f0f4ff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#d0d9ff',
  },
  dateBadgeText: { fontSize: 14, fontWeight: '500', color: '#2a3a8f' },
  dateBadgeSource: { fontSize: 12, color: '#7080b0', marginTop: 2 },
  editDateBtn: { paddingHorizontal: 10, paddingVertical: 6 },
  editDateText: { fontSize: 13, color: '#4a6cf7', fontWeight: '600' },
  predictBox: {
    marginTop: 12,
    padding: 14,
    backgroundColor: '#eaf3ff',
    borderRadius: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  predictTitle: { fontSize: 16, fontWeight: '600' },
  predictConf: { fontSize: 13, color: '#555', marginLeft: 8 },
  predictNotes: { fontSize: 13, color: '#333', marginTop: 6, width: '100%' },
  scorePicker: { marginTop: 10, padding: 12, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: '#e0e0e0' },
  scorePickerLabel: { fontSize: 13, fontWeight: '600', color: '#444', marginBottom: 8 },
  scorePickerHint: { fontSize: 12, fontWeight: '400', color: '#999' },
  scoreButtons: { flexDirection: 'row', gap: 6 },
  scoreBtn: { flex: 1, paddingVertical: 8, borderRadius: 6, borderWidth: 1, borderColor: '#ccc', alignItems: 'center', backgroundColor: '#f7f7f9' },
  scoreBtnSelected: { backgroundColor: '#4a6cf7', borderColor: '#4a6cf7' },
  scoreBtnText: { fontSize: 15, fontWeight: '600', color: '#555' },
  scoreBtnTextSelected: { color: '#fff' },
  foodRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  removeBtn: { paddingHorizontal: 10, paddingVertical: 4 },
  addLink: { color: '#4a6cf7', fontWeight: '500', marginTop: 4 },
  btn: {
    marginTop: 28,
    backgroundColor: '#4a6cf7',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalBox: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 24,
  },
  modalTitle: { fontSize: 17, fontWeight: '600', marginBottom: 6 },
  modalHint: { fontSize: 13, color: '#888', marginBottom: 12 },
  modalInput: { marginBottom: 4 },
  modalError: { fontSize: 13, color: '#c33', marginBottom: 8 },
  modalButtons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modalBtn: { flex: 1, paddingVertical: 12, borderRadius: 8, alignItems: 'center' },
  modalBtnCancel: { backgroundColor: '#f0f0f0' },
  modalBtnCancelText: { color: '#555', fontWeight: '500' },
  modalBtnConfirm: { backgroundColor: '#4a6cf7' },
  modalBtnConfirmText: { color: '#fff', fontWeight: '600' },
});
