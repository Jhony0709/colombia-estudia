/**
 * Leer un archivo del teléfono (18/12). El `fetch` global de Expo no sube `{ uri }` dentro de un
 * `FormData` (`expo/src/winter/fetch/convertFormData.ts`): se leen los bytes y se mandan tal cual.
 */
export function readFileBytes(uri: string): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.responseType = 'arraybuffer';
    xhr.onload = () =>
      xhr.response instanceof ArrayBuffer && xhr.response.byteLength > 0
        ? resolve(new Uint8Array(xhr.response))
        : reject(new Error('empty'));
    xhr.onerror = () => reject(new Error('read'));
    xhr.open('GET', uri);
    xhr.send();
  });
}
