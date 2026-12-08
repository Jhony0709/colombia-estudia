import '@testing-library/jest-dom';

// jsdom no tiene la Web Animations API; Fluxus la consulta al desmontar (plan/14-fluxus-web.md).
if (typeof Element !== 'undefined' && !Element.prototype.getAnimations) {
  Element.prototype.getAnimations = () => [];
}

// jsdom no trae `showModal`: el `Dialog` de Fluxus abre un `<dialog>` nativo.
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}
