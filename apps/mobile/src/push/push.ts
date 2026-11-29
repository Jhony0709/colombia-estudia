import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { request } from '../api';
import { copy } from '../copy';

/** El chat que se tiene a la vista: su aviso no se muestra, como en WhatsApp (29/11). */
let openChat: string | null = null;
export const setOpenChat = (id: string | null) => {
  openChat = id;
};

// Con la app abierta el aviso de otro chat se ve arriba; el del chat a la vista, no.
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const href = notification.request.content.data?.href;
    const here = openChat !== null && href === `/mensajes/${openChat}`;
    return {
      shouldShowBanner: !here,
      shouldShowList: !here,
      shouldPlaySound: !here,
      shouldSetBadge: false,
    };
  },
});

/** `on`: registrado. `ask`: se puede pedir el permiso. `off`: lo negó, o este teléfono no puede. */
export type PushState = 'on' | 'ask' | 'off';

/** El token con que este teléfono quedó registrado, para borrarlo al cerrar sesión. */
let registered: string | null = null;
/** Android vuelve a anunciar el token del sistema cada vez que se pide: solo uno distinto registra. */
let device: unknown = null;
let watching: { remove(): void } | null = null;

/** Android no pregunta por el permiso sin un canal, y el servidor manda cada aviso a uno de estos. */
async function channels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const [id, name] of Object.entries(copy.push.channels)) {
    await Notifications.setNotificationChannelAsync(id, {
      name,
      importance: AndroidImportance.HIGH,
    });
  }
}

async function register(): Promise<void> {
  const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
  const devicePushToken = await Notifications.getDevicePushTokenAsync();
  device = devicePushToken.data;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId, devicePushToken });
  if (token !== registered) {
    await request<unknown>('/api/push/devices', {
      method: 'PUT',
      body: { token, platform: Platform.OS },
    });
    registered = token;
  }
  // El sistema puede cambiar el token con la app abierta.
  watching ??= Notifications.addPushTokenListener(({ data }) => {
    if (data !== device) void register().catch(() => undefined);
  });
}

/** Al entrar: con permiso, registra el teléfono; sin él, dice si se puede pedir. No pregunta nada. */
export async function syncPush(): Promise<PushState> {
  await channels();
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return permission.canAskAgain ? 'ask' : 'off';
  await register();
  return 'on';
}

/** «Activar avisos»: el diálogo del sistema y, con permiso, el registro. */
export async function enablePush(): Promise<PushState> {
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) return 'off';
  await register();
  return 'on';
}

/**
 * Antes de cerrar sesión, con ella aún viva: el servidor olvida el teléfono. Y el teléfono se da
 * de baja del push siempre, haya red o no y se llegara a registrar o no: sin sesión no puede
 * seguir enseñando nombres de contactos.
 */
export async function forgetPush(): Promise<void> {
  const token = registered;
  registered = null;
  device = null;
  watching?.remove();
  watching = null;
  if (token) {
    await request<unknown>('/api/push/devices', { method: 'DELETE', body: { token } }).catch(
      () => undefined
    );
  }
  await Notifications.unregisterForNotificationsAsync().catch(() => undefined);
}
