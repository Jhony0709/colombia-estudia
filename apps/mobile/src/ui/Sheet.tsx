import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BottomSheet, type BottomSheetProps } from '@fluxus-ui/native';
import { copy } from '../copy';

/** Lo que tapa el teclado abierto; 0 cerrado. */
export function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    // En iOS «will» llega con la animación; Android solo tiene «did».
    const show = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hide = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const shown = Keyboard.addListener(show, (e) => setHeight(e.endCoordinates.height));
    const hidden = Keyboard.addListener(hide, () => setHeight(0));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return height;
}

/**
 * La hoja de la app: la de Fluxus con su asa en español y lo de abajo sobre la raya de inicio y
 * sobre el teclado, que en su ventana no empuja nada.
 */
export function Sheet(props: Omit<BottomSheetProps, 'inset' | 'closeLabel'>) {
  const { bottom } = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  return <BottomSheet closeLabel={copy.sheetClose} inset={Math.max(bottom, keyboard)} {...props} />;
}
