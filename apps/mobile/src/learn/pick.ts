import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { MAX_PHOTOS, type Picked } from './submit';

const photosOf = (result: ImagePicker.ImagePickerResult): Picked[] =>
  result.canceled
    ? []
    : result.assets.map((a) => ({ kind: 'photo', uri: a.uri, width: a.width, height: a.height }));

/** `null`: no dio permiso para la cámara. */
export async function takePhoto(): Promise<Picked[] | null> {
  const { granted } = await ImagePicker.requestCameraPermissionsAsync();
  if (!granted) return null;
  return photosOf(await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 }));
}

export async function choosePhotos(room: number = MAX_PHOTOS): Promise<Picked[]> {
  return photosOf(
    await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: room,
      orderedSelection: true,
      quality: 1,
    })
  );
}

export async function choosePdf(): Promise<Picked | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
  });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return null;
  return { kind: 'pdf', uri: asset.uri, name: asset.name, size: asset.size ?? 0 };
}
