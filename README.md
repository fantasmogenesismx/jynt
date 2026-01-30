# jynt - Generador de Sonido desde Raw Data

Una aplicación web experimental que convierte datos en bruto de cualquier archivo en sonido manipulable en tiempo real.

## 🎵 ¿Qué es jynt?

jynt es una herramienta web que toma archivos de cualquier tipo (imágenes, documentos, PDFs, texto, etc.), extrae sus datos binarios y los convierte en sonido usando diferentes motores de síntesis. El usuario puede editar estos datos en tiempo real y aplicar efectos de audio para crear experiencias sonoras únicas.

## ✨ Características

### Carga y Procesamiento de Archivos
- Soporte para cualquier tipo de archivo
- Extracción automática de datos binarios (raw data)
- Visualización hexadecimal y decimal de los datos
- Editor en tiempo real para modificar los datos

### Motores de Síntesis
- **Oscilador**: Síntesis clásica con formas de onda básicas
- **Granular**: Síntesis granular para texturas complejas
- **FM Síntesis**: Modulación de frecuencia para sonidos metálicos
- **Wavetable**: Síntesis por tabla de ondas usando los datos del archivo
- **Noise**: Generación de ruido modulado por los datos

### Efectos de Audio
- **Delay**: Eco con control de tiempo y feedback
- **Reverb**: Reverberación espacial
- **Overdrive**: Distorsión cálida
- **Bitcrush**: Reducción de bits para sonidos lo-fi
- **Filter**: Filtros pasa-bajo, pasa-alto y pasa-banda

### Controles en Tiempo Real
- Control de volumen, velocidad y pitch
- Activación/desactivación individual de efectos
- Parámetros ajustables para cada efecto
- Editor de texto para modificar datos en vivo

## 🚀 Instalación y Uso

### Subir a Hosting Web

La aplicación está lista para ser subida a cualquier hosting web estático. Sigue estos pasos:

#### 1. Hostings Gratuitos Recomendados:
- **Netlify** (recomendado)
- **Vercel**
- **GitHub Pages**
- **Surge.sh**

#### 2. Para Netlify (método más simple):
1. Ve a [netlify.com](https://netlify.com)
2. Crea una cuenta gratuita
3. Arrastra toda la carpeta `jynt` al área de "Deploy" de Netlify
4. ¡Listo! Tu aplicación estará disponible en una URL única

#### 3. Para cualquier hosting web:
1. Sube todos los archivos a la carpeta raíz de tu hosting:
   - `index.html`
   - `styles.css`
   - `script.js`
   - `README.md`
   - `fantasmo.png` (logo - opcional)
2. Asegúrate de que `index.html` sea el archivo principal
3. La aplicación estará disponible en tu dominio

**Nota sobre el logo:** Si tienes el archivo `fantasmo.png`, súbelo junto con los demás archivos. Si no, la aplicación funcionará perfectamente usando solo el emoji 👻.

#### 4. Para desarrollo local:
1. Abre `index.html` directamente en tu navegador
2. O usa un servidor local (recomendado):
   ```bash
   # Con Python
   python -m http.server 8000
   
   # Con Node.js
   npx http-server
   ```

## 🎛️ Cómo Usar

### Paso 1: Cargar un Archivo
1. Arrastra cualquier archivo a la zona de carga
2. O haz clic para seleccionar un archivo desde tu computadora
3. jynt mostrará información del archivo y extraerá los datos

### Paso 2: Editar Raw Data
1. Los datos aparecerán en el editor de texto
2. Puedes eliminar líneas, copiar, pegar y modificar
3. Los cambios afectan directamente el sonido generado

### Paso 3: Controlar el Audio
1. Selecciona un motor de síntesis
2. Ajusta volumen, velocidad y pitch
3. Activa efectos de audio según desees
4. Presiona "Reproducir" para escuchar el resultado

### Paso 4: Experimentar
1. Prueba diferentes combinaciones de efectos
2. Modifica los datos mientras suena
3. Cambia entre motores de síntesis
4. Carga diferentes tipos de archivos para sonidos únicos

## 🔧 Características Técnicas

### Compatibilidad
- Navegadores modernos con soporte para Web Audio API
- Chrome, Firefox, Safari, Edge (versiones recientes)
- Funciona en desktop y móvil

### Tecnologías Utilizadas
- **HTML5**: Estructura de la aplicación
- **CSS3**: Diseño moderno y responsivo
- **JavaScript ES6+**: Lógica de la aplicación
- **Web Audio API**: Síntesis y efectos de audio
- **FileReader API**: Lectura de archivos

### Limitaciones
- Los archivos muy grandes se procesan solo parcialmente (primeros 2000 bytes)
- Algunos navegadores pueden requerir interacción del usuario para activar audio
- La calidad del sonido depende del contenido del archivo

## 🎨 Personalización

### Modificar Estilos
Edita `styles.css` para cambiar:
- Colores y temas
- Diseño de la interfaz
- Animaciones y transiciones

### Agregar Nuevos Motores de Síntesis
En `script.js`, agrega nuevos casos en el método `generateAudio()`:
```javascript
case 'nuevo_motor':
    this.generateNuevoMotor(dataValues);
    break;
```

### Nuevos Efectos de Audio
Extiende la clase `JyntAudioEngine` con nuevos efectos en `setupEffects()`.

## 🐛 Solución de Problemas

### El audio no se reproduce
1. Verifica que tu navegador soporte Web Audio API
2. Asegúrate de haber interactuado con la página (haz clic en algo)
3. Revisa que el volumen no esté en 0
4. Prueba con otro archivo

### La aplicación no carga
1. Verifica que todos los archivos estén en el servidor
2. Revisa la consola del navegador para errores
3. Asegúrate de que el hosting soporte archivos estáticos

### Rendimiento lento
1. Prueba con archivos más pequeños
2. Desactiva algunos efectos
3. Reduce la velocidad de reproducción

## 📝 Licencia

Este proyecto está bajo la Licencia MIT. Puedes usar, modificar y distribuir libremente.

## 👨‍💻 Autor

Creado por [@fantasmogenesis](https://github.com/fantasmogenesis)

💖 **Apoya el proyecto:** [Ko-fi](https://ko-fi.com/fantamosgenesis)

## 🤝 Contribuciones

¡Las contribuciones son bienvenidas! Si tienes ideas para mejorar jynt:

1. Fork el proyecto
2. Crea una rama para tu feature
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request

## 🌟 Ejemplos de Uso

### Archivos Recomendados para Experimentar
- **Imágenes**: JPG, PNG, GIF (crean patrones rítmicos interesantes)
- **Audio**: MP3, WAV (patrones complejos y melódicos)
- **Documentos**: PDF, DOCX (estructuras harmónicas)
- **Código**: JS, HTML, CSS (secuencias algorítmicas)
- **Ejecutables**: EXE, APP (sonidos experimentales)

### Combinaciones de Efectos Recomendadas
- **Ambient**: Motor Granular + Reverb + Filter
- **Experimental**: Motor Wavetable + Bitcrush + Overdrive
- **Melódico**: Motor Oscilador + Delay + Filter
- **Textural**: Motor Noise + Reverb + Delay

---

¡Experimenta, crea y comparte tus creaciones sonoras únicas con jynt! 🎵✨ 
