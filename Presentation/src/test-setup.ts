// Desde Node 25 existe un localStorage global de Node que tapa al de jsdom en las pruebas
// (queda undefined o sin clear()). Se vuelve a usar el de jsdom, que es el que tiene el navegador.
const jsdom = (globalThis as { jsdom?: { window: Window } }).jsdom;

if (jsdom && typeof globalThis.localStorage?.clear !== 'function') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: jsdom.window.localStorage,
    configurable: true,
    writable: true,
  });
}
