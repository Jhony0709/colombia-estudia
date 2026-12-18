require('react-native-reanimated').setUpTests();

// La marca no se mueve en las pruebas (30/11): como con movimiento reducido. brandMotion.test lo cambia.
jest.mock('./src/ui/quiet', () => ({ useQuiet: () => true }));

// La ayuda flotante pide el contacto y necesita la zona segura: fuera de las pantallas, se prueba sola (help.test).
jest.mock('./src/ui/help', () => ({
  ...jest.requireActual('./src/ui/help'),
  HelpAction: jest.fn(() => null),
}));

// Keychain y Keystore no existen en Jest: un almacén en memoria.
jest.mock('expo-secure-store', () => {
  const store = new Map();
  return {
    getItemAsync: jest.fn(async (key) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key, value) => void store.set(key, value)),
    deleteItemAsync: jest.fn(async (key) => void store.delete(key)),
  };
});

// expo-router sin navegador: lo que usan las pantallas.
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  const router = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
  return {
    router,
    useRouter: () => router,
    useLocalSearchParams: jest.fn(() => ({})),
    useFocusEffect: (effect) => useEffect(effect, [effect]),
    Redirect: () => null,
    Stack: () => null,
  };
});

// Sin audio nativo: un reproductor y una grabadora que se pueden inspeccionar.
jest.mock('expo-audio', () => {
  const player = { play: jest.fn(), pause: jest.fn(), seekTo: jest.fn(async () => undefined) };
  const recorder = {
    isRecording: false,
    uri: 'file:///cache/nota.m4a',
    prepareToRecordAsync: jest.fn(async () => undefined),
    record: jest.fn(() => {
      recorder.isRecording = true;
    }),
    stop: jest.fn(async () => {
      recorder.isRecording = false;
    }),
  };
  return {
    player,
    recorder,
    AudioQuality: { MEDIUM: 64 },
    IOSOutputFormat: { MPEG4AAC: 'aac ' },
    useAudioRecorder: jest.fn(() => recorder),
    useAudioRecorderState: jest.fn(() => ({
      canRecord: true,
      isRecording: recorder.isRecording,
      durationMillis: 0,
      fileSize: 0,
      mediaServicesDidReset: false,
      url: null,
    })),
    requestRecordingPermissionsAsync: jest.fn(async () => ({ granted: true })),
    setAudioModeAsync: jest.fn(async () => undefined),
    useAudioPlayer: jest.fn(() => player),
    useAudioPlayerStatus: jest.fn(() => ({
      playing: false,
      currentTime: 0,
      duration: 0,
      didJustFinish: false,
    })),
  };
});

// Sin servicio de push: con permiso y un token fijo; cada prueba cambia lo que necesita.
jest.mock('expo-notifications', () => ({
  DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
  AndroidImportance: { HIGH: 6 },
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn(async () => null),
  getPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  requestPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getDevicePushTokenAsync: jest.fn(async () => ({ type: 'ios', data: 'device-test' })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: 'ExponentPushToken[test]' })),
  unregisterForNotificationsAsync: jest.fn(async () => undefined),
  addPushTokenListener: jest.fn(() => ({ remove: jest.fn() })),
  useLastNotificationResponse: jest.fn(() => null),
  clearLastNotificationResponseAsync: jest.fn(async () => undefined),
}));

// El reporte de caídas: se comprueba qué manda.
jest.mock('@sentry/react-native', () => ({ init: jest.fn(), captureException: jest.fn() }));

// La pantalla de arranque es nativa.
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hide: jest.fn(),
}));

// El navegador de la app: se comprueba qué abre.
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({ type: 'dismiss' })),
}));

// La WebView como una vista que guarda sus props: las pruebas mandan sus mensajes.
jest.mock('react-native-webview', () => {
  const { View } = require('react-native');
  return { WebView: (props) => require('react').createElement(View, props) };
});

// La entrega desde la app (29/11): cámara, fotos, archivos y la subida.
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true, assets: null })),
}));
jest.mock('expo-image-manipulator', () => {
  const saveAsync = jest.fn(async () => ({
    uri: 'file:///out.jpg',
    width: 1,
    height: 1,
    base64: 'AA==',
  }));
  const context = { resize: jest.fn(), renderAsync: jest.fn(async () => ({ saveAsync })) };
  return {
    ImageManipulator: { manipulate: jest.fn(() => context) },
    SaveFormat: { JPEG: 'jpeg', PNG: 'png' },
  };
});
jest.mock('expo/fetch', () => ({ fetch: jest.fn(async () => ({ ok: true })) }));
