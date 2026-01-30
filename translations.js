// Sistema de traducciones para jynt
class TranslationManager {
    constructor() {
        this.currentLang = 'es';
        this.init();
    }

    init() {
        this.setupLanguageButtons();
        this.updateLanguage('es'); // Comenzar en español
    }

    setupLanguageButtons() {
        const langButtons = document.querySelectorAll('.lang-btn');
        
        langButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const lang = btn.getAttribute('data-lang');
                this.updateLanguage(lang);
                
                // Actualizar estado activo de los botones
                langButtons.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
            });
        });
    }

    updateLanguage(lang) {
        this.currentLang = lang;
        
        // Actualizar elementos con atributos data-es y data-en
        const elements = document.querySelectorAll('[data-es][data-en]');
        
        elements.forEach(element => {
            const translation = element.getAttribute(`data-${lang}`);
            if (translation) {
                element.textContent = translation;
            }
        });

        // Actualizar texto de donación especial (con enlace en el medio)
        this.updateDonationText(lang);

        // Actualizar el atributo lang del HTML
        document.documentElement.lang = lang;
        
        // Actualizar el título de la página
        const title = lang === 'es' ? 'jynt - Convertidor de archivos a sonido' : 'jynt - File to sound converter';
        document.title = title;
    }

    updateDonationText(lang) {
        const donationText = document.querySelector('.donation-text');
        if (donationText) {
            const startText = donationText.getAttribute(`data-${lang}`);
            const endText = donationText.getAttribute(`data-${lang}-end`);
            const linkText = lang === 'es' ? 'donar' : 'donate';
            
            donationText.innerHTML = `${startText}<a href="https://ko-fi.com/fantasm0genesis" target="_blank" class="donation-link">${linkText}</a>${endText}`;
        }
    }

    // Función para obtener texto traducido dinámicamente
    getText(key) {
        const translations = {
            es: {
                'processing': 'Procesando...',
                'error': 'Error al convertir el archivo. Inténtalo de nuevo.',
                'file_converted': 'Archivo convertido exitosamente',
                'convert_to_sound': 'Convertir a sonido'
            },
            en: {
                'processing': 'Processing...',
                'error': 'Error converting file. Please try again.',
                'file_converted': 'File converted successfully',
                'convert_to_sound': 'Convert to sound'
            }
        };
        
        return translations[this.currentLang][key] || key;
    }
}

// Inicializar el sistema de traducciones cuando se carga la página
document.addEventListener('DOMContentLoaded', () => {
    window.translationManager = new TranslationManager();
}); 