import { WebGLApp } from "./app/WebGLApp.js";

window.addEventListener('load', () => {
    console.log('[main] window loaded, booting WebGLApp');
    try {
        new WebGLApp();
    } catch (e) {
        console.error('[main] Uncaught error during app init:', e);
    }
});


