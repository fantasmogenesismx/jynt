// Verificación de compatibilidad para jynt
// Este script verifica que todas las funcionalidades estén disponibles

(function() {
    'use strict';
    
    let compatibilityIssues = [];
    
    // Verificar soporte de Audio API
    if (!window.AudioContext && !window.webkitAudioContext) {
        compatibilityIssues.push('Tu navegador no soporta la Audio API necesaria para esta aplicación.');
    }
    
    // Verificar soporte de File API
    if (!window.File || !window.FileReader || !window.FileList || !window.Blob) {
        compatibilityIssues.push('Tu navegador no soporta la carga de archivos.');
    }
    
    // Verificar soporte de MediaRecorder
    if (!window.MediaRecorder) {
        console.warn('MediaRecorder no está disponible - la grabación de audio estará deshabilitada.');
    }
    
    // Verificar soporte de ArrayBuffer
    if (!window.ArrayBuffer) {
        compatibilityIssues.push('Tu navegador no soporta ArrayBuffer necesario para procesar archivos.');
    }
    
    // Si hay problemas críticos, mostrar mensaje
    if (compatibilityIssues.length > 0) {
        showCompatibilityError(compatibilityIssues);
    }
    
    function showCompatibilityError(issues) {
        // Crear overlay de error
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 0, 0, 0.9);
            z-index: 10000;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-family: 'Outfit', Arial, sans-serif;
        `;
        
        const messageBox = document.createElement('div');
        messageBox.style.cssText = `
            background: #222;
            padding: 2rem;
            border-radius: 12px;
            max-width: 500px;
            text-align: center;
            border: 2px solid #ff4444;
        `;
        
        messageBox.innerHTML = `
            <h2 style="color: #ff4444; margin-bottom: 1rem;">⚠️ Problemas de Compatibilidad</h2>
            <p style="margin-bottom: 1rem;">Se detectaron los siguientes problemas:</p>
            <ul style="text-align: left; margin-bottom: 2rem;">
                ${issues.map(issue => `<li style="margin-bottom: 0.5rem;">${issue}</li>`).join('')}
            </ul>
            <p style="margin-bottom: 1rem;"><strong>Recomendaciones:</strong></p>
            <ul style="text-align: left; margin-bottom: 2rem;">
                <li style="margin-bottom: 0.5rem;">Usa Chrome, Firefox, Safari o Edge actualizado</li>
                <li style="margin-bottom: 0.5rem;">Asegúrate de que JavaScript esté habilitado</li>
                <li style="margin-bottom: 0.5rem;">Verifica que no haya bloqueadores de contenido activos</li>
            </ul>
            <button onclick="this.closest('.compatibility-overlay').remove()" 
                    style="background: #ff4444; color: white; border: none; padding: 0.8rem 1.5rem; 
                           border-radius: 8px; cursor: pointer; font-size: 1rem;">
                Continuar de todas formas
            </button>
        `;
        
        overlay.className = 'compatibility-overlay';
        overlay.appendChild(messageBox);
        document.body.appendChild(overlay);
    }
    
    // Verificar que los archivos CSS y JS se cargaron
    window.addEventListener('load', function() {
        setTimeout(function() {
            // Verificar que los estilos se aplicaron
            const body = document.body;
            const computedStyle = window.getComputedStyle(body);
            
            if (computedStyle.backgroundColor === 'rgba(0, 0, 0, 0)' || computedStyle.backgroundColor === 'transparent') {
                console.warn('Los estilos CSS podrían no haberse cargado correctamente');
                // Intentar recargar CSS
                const link = document.querySelector('link[href="styles.css"]');
                if (link) {
                    link.href = 'styles.css?' + new Date().getTime();
                }
            }
        }, 500);
    });
    
})(); 