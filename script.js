// jynt - Generador de Sonido desde Raw Data
// por @fantasmogenesis

class JyntAudioEngine {
    constructor() {
        this.audioContext = null;
        this.isPlaying = false;
        this.rawData = null;
        this.sourceNode = null;
        this.masterGain = null;
        this.effectsChain = {};
        this.currentSynthEngine = 'oscillator';
        this.audioBuffer = null;
        this.intervalId = null;
        this.isRecording = false;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.recordingStream = null;
        
        // Variables para tracking de imágenes
        this.currentFile = null;
        this.isImageFile = false;
        this.imageArrayBuffer = null; // Guardar el ArrayBuffer completo de la imagen
        this.imageMetadata = null;
        
        // Parámetros de síntesis
        this.params = {
            volume: 0.5,
            speed: 1,
            pitch: 1
        };
        
        // Parámetros específicos de cada motor
        this.engineParams = {
            oscillator: {
                waveform: 'sine',
                detune: 0
            },
            granular: {
                grainSize: 50,
                grainDensity: 20
            },
            fm: {
                modIndex: 2,
                ratio: 2
            },
            wavetable: {
                position: 0.5,
                interpolation: 0.5
            },
            noise: {
                type: 'white',
                filter: 5000
            }
        };
        
        this.init();
    }
    
    async init() {
        try {
            // Verificar soporte de audio
            if (!window.AudioContext && !window.webkitAudioContext) {
                throw new Error('Audio API no soportada por este navegador');
            }
            
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
            
            // Verificar que el contexto se creó correctamente
            if (!this.audioContext) {
                throw new Error('No se pudo crear el contexto de audio');
            }
            
            this.masterGain = this.audioContext.createGain();
            this.masterGain.connect(this.audioContext.destination);
            this.masterGain.gain.value = this.params.volume;
            
            // Configurar grabación
            this.setupRecording();
            this.setupEffects();
            
            console.log('Audio engine inicializado correctamente');
        } catch (error) {
            console.error('Error inicializando audio context:', error);
            // Mostrar mensaje de error al usuario
            this.showErrorMessage('Error al inicializar el audio. Por favor, recarga la página.');
        }
    }
    
    showErrorMessage(message) {
        // Crear un mensaje de error visible para el usuario
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: #ff4444;
            color: white;
            padding: 1rem;
            border-radius: 8px;
            z-index: 1000;
            max-width: 300px;
        `;
        errorDiv.textContent = message;
        document.body.appendChild(errorDiv);
        
        // Remover después de 5 segundos
        setTimeout(() => {
            if (errorDiv.parentNode) {
                errorDiv.parentNode.removeChild(errorDiv);
            }
        }, 5000);
    }
    
    setupEffects() {
        // Delay
        this.effectsChain.delay = {
            node: this.audioContext.createDelay(1.0),
            feedback: this.audioContext.createGain(),
            wet: this.audioContext.createGain(),
            dry: this.audioContext.createGain()
        };
        
        // Configurar delay
        this.effectsChain.delay.node.delayTime.value = 0.3;
        this.effectsChain.delay.feedback.gain.value = 0.3;
        this.effectsChain.delay.wet.gain.value = 0;
        this.effectsChain.delay.dry.gain.value = 1;
        
        // Conectar delay
        this.effectsChain.delay.node.connect(this.effectsChain.delay.feedback);
        this.effectsChain.delay.feedback.connect(this.effectsChain.delay.node);
        this.effectsChain.delay.node.connect(this.effectsChain.delay.wet);
        
        // Reverb (ConvolverNode simulado con delay múltiple)
        this.effectsChain.reverb = {
            input: this.audioContext.createGain(),
            output: this.audioContext.createGain(),
            wet: this.audioContext.createGain(),
            dry: this.audioContext.createGain()
        };
        
        this.effectsChain.reverb.wet.gain.value = 0;
        this.effectsChain.reverb.dry.gain.value = 1;
        
        // Filter
        this.effectsChain.filter = this.audioContext.createBiquadFilter();
        this.effectsChain.filter.type = 'lowpass';
        this.effectsChain.filter.frequency.value = 1000;
        this.effectsChain.filter.Q.value = 1;
        
        // Overdrive (WaveShaper)
        this.effectsChain.overdrive = this.audioContext.createWaveShaper();
        this.effectsChain.overdrive.curve = this.makeDistortionCurve(5);
        this.effectsChain.overdrive.oversample = '4x';
        
        // Chorus
        this.effectsChain.chorus = {
            delay1: this.audioContext.createDelay(0.1),
            delay2: this.audioContext.createDelay(0.1),
            lfo1: this.audioContext.createOscillator(),
            lfo2: this.audioContext.createOscillator(),
            lfoGain1: this.audioContext.createGain(),
            lfoGain2: this.audioContext.createGain(),
            wet: this.audioContext.createGain(),
            dry: this.audioContext.createGain()
        };
        
        // Configurar chorus
        this.effectsChain.chorus.delay1.delayTime.value = 0.02;
        this.effectsChain.chorus.delay2.delayTime.value = 0.03;
        this.effectsChain.chorus.wet.gain.value = 0;
        this.effectsChain.chorus.dry.gain.value = 1;
        this.effectsChain.chorus.lfoGain1.gain.value = 0.015;
        this.effectsChain.chorus.lfoGain2.gain.value = 0.015;
        
        // Configurar LFOs del chorus
        this.effectsChain.chorus.lfo1.type = 'sine';
        this.effectsChain.chorus.lfo1.frequency.value = 1.5;
        this.effectsChain.chorus.lfo2.type = 'sine';
        this.effectsChain.chorus.lfo2.frequency.value = 2.3; // Ligeramente diferente para más riqueza
        
        // Conectar chorus
        this.effectsChain.chorus.lfo1.connect(this.effectsChain.chorus.lfoGain1);
        this.effectsChain.chorus.lfoGain1.connect(this.effectsChain.chorus.delay1.delayTime);
        this.effectsChain.chorus.lfo2.connect(this.effectsChain.chorus.lfoGain2);
        this.effectsChain.chorus.lfoGain2.connect(this.effectsChain.chorus.delay2.delayTime);
        
        // Iniciar LFOs del chorus
        this.effectsChain.chorus.lfo1.start();
        this.effectsChain.chorus.lfo2.start();
        
        // Flanger
        this.effectsChain.flanger = {
            delay: this.audioContext.createDelay(0.1),
            feedback: this.audioContext.createGain(),
            wet: this.audioContext.createGain(),
            dry: this.audioContext.createGain(),
            lfo: this.audioContext.createOscillator(),
            lfoGain: this.audioContext.createGain()
        };
        
        // Configurar flanger
        this.effectsChain.flanger.delay.delayTime.value = 0.005;
        this.effectsChain.flanger.feedback.gain.value = 0.5;
        this.effectsChain.flanger.wet.gain.value = 0;
        this.effectsChain.flanger.dry.gain.value = 1;
        this.effectsChain.flanger.lfoGain.gain.value = 0.005; // Profundidad
        
        // Configurar LFO (Low Frequency Oscillator)
        this.effectsChain.flanger.lfo.type = 'sine';
        this.effectsChain.flanger.lfo.frequency.value = 0.5; // Velocidad
        
        // Conectar flanger
        this.effectsChain.flanger.lfo.connect(this.effectsChain.flanger.lfoGain);
        this.effectsChain.flanger.lfoGain.connect(this.effectsChain.flanger.delay.delayTime);
        this.effectsChain.flanger.delay.connect(this.effectsChain.flanger.feedback);
        this.effectsChain.flanger.feedback.connect(this.effectsChain.flanger.delay);
        this.effectsChain.flanger.delay.connect(this.effectsChain.flanger.wet);
        
        // Iniciar LFO
        this.effectsChain.flanger.lfo.start();
    }
    
    setupRecording() {
        // Crear MediaStreamDestination para grabación
        this.recordingDestination = this.audioContext.createMediaStreamDestination();
        
        // Conectar masterGain tanto a destination como a grabación
        this.masterGain.connect(this.recordingDestination);
        
        // Configurar stream para grabación
        this.recordingStream = this.recordingDestination.stream;
    }
    
    makeDistortionCurve(amount) {
        const samples = 44100;
        const curve = new Float32Array(samples);
        const deg = Math.PI / 180;
        
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / samples - 1;
            curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
        }
        
        return curve;
    }
    
    setupEventListeners() {
        // File input
        const fileInput = document.getElementById('fileInput');
        const fileDropZone = document.getElementById('fileDropZone');
        
        fileInput.addEventListener('change', (e) => this.handleFileSelect(e.target.files[0]));
        
        // Drag & Drop
        fileDropZone.addEventListener('click', () => fileInput.click());
        fileDropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            fileDropZone.classList.add('drag-over');
        });
        fileDropZone.addEventListener('dragleave', () => {
            fileDropZone.classList.remove('drag-over');
        });
        fileDropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            fileDropZone.classList.remove('drag-over');
            const files = e.dataTransfer.files;
            if (files.length > 0) {
                this.handleFileSelect(files[0]);
            }
        });
        
        // Controls
        document.getElementById('playBtn').addEventListener('click', () => this.play());
        document.getElementById('stopBtn').addEventListener('click', () => this.stop());
        document.getElementById('clearBtn').addEventListener('click', () => this.clearData());
        document.getElementById('randomizeBtn').addEventListener('click', () => this.randomizeData());
        // downloadBtn removed (handled via downloadMidiBtn in DOMContentLoaded)
        
        // Synth engine
        document.getElementById('synthEngine').addEventListener('change', (e) => {
            this.currentSynthEngine = e.target.value;
        });
        
        // Raw data editor - actualizar imagen en tiempo real si es una imagen
        let imageUpdateTimeout;
        document.getElementById('rawDataEditor').addEventListener('input', (e) => {
            this.rawData = e.target.value;
            
            // Si es una imagen, actualizar visualización con debounce
            if (this.isImageFile) {
                clearTimeout(imageUpdateTimeout);
                imageUpdateTimeout = setTimeout(() => {
                    this.renderImageFromRawData();
                }, 500); // Esperar 500ms después de que el usuario deje de escribir
            }
        });
        
        // Parameters
        const volumeSlider = document.getElementById('volumeSlider');
        const speedSlider = document.getElementById('speedSlider');
        const pitchSlider = document.getElementById('pitchSlider');
        
        volumeSlider.addEventListener('input', (e) => {
            this.params.volume = parseFloat(e.target.value);
            document.getElementById('volumeValue').textContent = this.params.volume.toFixed(2);
            if (this.masterGain) {
                this.masterGain.gain.value = this.params.volume;
            }
        });
        
        speedSlider.addEventListener('input', (e) => {
            this.params.speed = parseFloat(e.target.value);
            document.getElementById('speedValue').textContent = this.params.speed.toFixed(1);
        });
        
        pitchSlider.addEventListener('input', (e) => {
            this.params.pitch = parseFloat(e.target.value);
            document.getElementById('pitchValue').textContent = this.params.pitch.toFixed(1);
        });
    }
    
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    readFileAsArrayBuffer(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('Error leyendo archivo'));
            reader.readAsArrayBuffer(file);
        });
    }
    
    extractRawData(arrayBuffer, file) {
        const uint8Array = new Uint8Array(arrayBuffer);
        let rawDataString = '';
        
        // Diferentes métodos de extracción según el tipo de archivo
        if (file.type.startsWith('text/') || file.name.endsWith('.txt') || file.name.endsWith('.md')) {
            // Para archivos de texto, usar TextDecoder
            const decoder = new TextDecoder('utf-8');
            rawDataString = decoder.decode(uint8Array);
        } else {
            // Para otros archivos, convertir bytes a representación hexadecimal y decimal
            const lines = [];
            for (let i = 0; i < Math.min(uint8Array.length, 2000); i += 16) {
                const chunk = uint8Array.slice(i, i + 16);
                const hex = Array.from(chunk).map(b => b.toString(16).padStart(2, '0')).join(' ');
                const dec = Array.from(chunk).map(b => b.toString().padStart(3, ' ')).join(' ');
                const ascii = Array.from(chunk).map(b => b >= 32 && b <= 126 ? String.fromCharCode(b) : '.').join('');
                lines.push(`${i.toString(16).padStart(8, '0')}: ${hex.padEnd(48, ' ')} | ${dec.padEnd(48, ' ')} | ${ascii}`);
            }
            rawDataString = lines.join('\n');
            
            if (uint8Array.length > 2000) {
                rawDataString += `\n... (mostrando primeros 2000 bytes de ${uint8Array.length} totales)`;
            }
        }
        
        this.rawData = rawDataString;
        document.getElementById('rawDataEditor').value = rawDataString;
    }
    
    play(rawDataInput = null) {
        // Obtener datos del textarea si no se pasan datos específicos
        const textareaData = document.getElementById('rawDataEditor').value;
        const dataToUse = rawDataInput || this.rawData || textareaData;
        
        if (!dataToUse || dataToUse.trim() === '') {
            alert('No hay datos para generar sonido. Escribe números o carga un archivo.');
            return;
        }
        
        if (this.isPlaying) {
            this.stop();
        }
        
        this.isPlaying = true;
        this.rawData = dataToUse; // Actualizar rawData con los datos actuales
        
        try {
            // Reanudar audio context si está suspendido
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            
            this.generateAudio();
            
        } catch (error) {
            console.error('Error reproduciendo audio:', error);
            alert('Error al reproducir audio: ' + error.message);
            this.isPlaying = false;
        }
    }
    
    stop() {
        if (this.sourceNode) {
            this.sourceNode.disconnect();
            this.sourceNode = null;
        }
        
        if (this.intervalId) {
            clearInterval(this.intervalId);
            this.intervalId = null;
        }
        
        this.isPlaying = false;
    }
    
    generateAudio() {
        // Convertir raw data a valores numéricos
        const dataValues = this.rawDataToNumbers();
        
        if (dataValues.length === 0) {
            alert('No se pueden extraer datos numéricos del contenido');
            this.isPlaying = false;
            return;
        }
        
        // Generar audio según el motor de síntesis seleccionado
        switch (this.currentSynthEngine) {
            case 'oscillator':
                this.generateOscillatorAudio(dataValues);
                break;
            case 'granular':
                this.generateGranularAudio(dataValues);
                break;
            case 'fm':
                this.generateFMSynthesis(dataValues);
                break;
            case 'wavetable':
                this.generateWavetableAudio(dataValues);
                break;
            case 'noise':
                this.generateNoiseAudio(dataValues);
                break;
        }
    }
    
    async handleFileSelect(file) {
        if (!file) return;
        
        this.currentFile = file;
        
        // Mostrar info del archivo
        document.getElementById('fileName').textContent = file.name;
        document.getElementById('fileSize').textContent = this.formatFileSize(file.size);
        document.getElementById('fileInfo').style.display = 'block';
        
        // Detectar si es imagen
        this.isImageFile = file.type.startsWith('image/');
        
        try {
            const arrayBuffer = await this.readFileAsArrayBuffer(file);
            
            if (this.isImageFile) {
                this.imageArrayBuffer = arrayBuffer;
            }
            
            this.extractRawData(arrayBuffer, file);
            
            if (this.isImageFile) {
                this.renderImageFromRawData();
            } else {
                document.getElementById('imagePreview').style.display = 'none';
            }
        } catch (error) {
            console.error('Error leyendo archivo:', error);
            this.showErrorMessage('Error al leer el archivo: ' + error.message);
        }
    }
    
    rawDataToNumbers() {
        if (!this.rawData) return [];
        
        // Extraer todos los números del texto
        const numbers = this.rawData.match(/\d+/g);
        if (numbers) {
            return numbers.map(n => parseInt(n)).slice(0, 1000); // Limitar a 1000 valores
        }
        
        // Si no hay números, usar valores ASCII de caracteres
        return Array.from(this.rawData)
            .slice(0, 1000)
            .map(char => char.charCodeAt(0));
    }
    
    generateOscillatorAudio(dataValues) {
        let index = 0;
        
        const playNote = () => {
            if (!this.isPlaying || index >= dataValues.length) {
                this.stop();
                return;
            }
            
            // Crear oscilador
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            // Configurar frecuencia basada en datos
            const frequency = 200 + (dataValues[index] % 800) * this.params.pitch;
            oscillator.frequency.value = frequency;
            oscillator.type = ['sine', 'square', 'sawtooth', 'triangle'][index % 4];
            
            // Configurar envolvente
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.1, this.audioContext.currentTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.2);
            
            // Conectar a la cadena de efectos
            oscillator.connect(gainNode);
            this.connectEffectsChain(gainNode);
            
            // Reproducir
            oscillator.start();
            oscillator.stop(this.audioContext.currentTime + 0.2);
            
            index++;
        };
        
        // Reproducir notas en secuencia
        playNote();
        this.intervalId = setInterval(playNote, 100 / this.params.speed);
    }
    
    generateGranularAudio(dataValues) {
        // Síntesis granular simple
        let index = 0;
        
        const createGrain = () => {
            if (!this.isPlaying || index >= dataValues.length) {
                this.stop();
                return;
            }
            
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            const frequency = 100 + (dataValues[index] % 500) * this.params.pitch;
            const duration = 0.05 + (dataValues[index] % 50) / 1000;
            
            oscillator.frequency.value = frequency;
            oscillator.type = 'sine';
            
            // Envolvente granular
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.05, this.audioContext.currentTime + duration * 0.1);
            gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + duration);
            
            oscillator.connect(gainNode);
            this.connectEffectsChain(gainNode);
            
            oscillator.start();
            oscillator.stop(this.audioContext.currentTime + duration);
            
            index++;
        };
        
        createGrain();
        this.intervalId = setInterval(createGrain, 50 / this.params.speed);
    }
    
    generateFMSynthesis(dataValues) {
        // FM Synthesis simple
        let index = 0;
        
        const playFM = () => {
            if (!this.isPlaying || index >= dataValues.length) {
                this.stop();
                return;
            }
            
            const carrier = this.audioContext.createOscillator();
            const modulator = this.audioContext.createOscillator();
            const modulatorGain = this.audioContext.createGain();
            const carrierGain = this.audioContext.createGain();
            
            const baseFreq = 200 + (dataValues[index] % 400) * this.params.pitch;
            const modFreq = baseFreq * (1 + dataValues[index] % 5);
            const modDepth = 50 + (dataValues[index] % 200);
            
            carrier.frequency.value = baseFreq;
            modulator.frequency.value = modFreq;
            modulatorGain.gain.value = modDepth;
            
            carrier.type = 'sine';
            modulator.type = 'sine';
            
            modulator.connect(modulatorGain);
            modulatorGain.connect(carrier.frequency);
            carrier.connect(carrierGain);
            
            carrierGain.gain.setValueAtTime(0, this.audioContext.currentTime);
            carrierGain.gain.linearRampToValueAtTime(0.1, this.audioContext.currentTime + 0.01);
            carrierGain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.3);
            
            this.connectEffectsChain(carrierGain);
            
            carrier.start();
            modulator.start();
            carrier.stop(this.audioContext.currentTime + 0.3);
            modulator.stop(this.audioContext.currentTime + 0.3);
            
            index++;
        };
        
        playFM();
        this.intervalId = setInterval(playFM, 150 / this.params.speed);
    }
    
    generateWavetableAudio(dataValues) {
        // Síntesis por tabla de ondas usando los datos
        const bufferSize = 512;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);
        
        // Crear tabla de ondas desde los datos
        for (let i = 0; i < bufferSize; i++) {
            const dataIndex = Math.floor((i / bufferSize) * dataValues.length);
            data[i] = ((dataValues[dataIndex] % 256) - 128) / 128; // Normalizar a -1,1
        }
        
        let index = 0;
        
        const playWavetable = () => {
            if (!this.isPlaying || index >= dataValues.length) {
                this.stop();
                return;
            }
            
            const source = this.audioContext.createBufferSource();
            const gainNode = this.audioContext.createGain();
            
            source.buffer = buffer;
            source.playbackRate.value = 0.5 + (dataValues[index] % 100) / 100 * this.params.pitch;
            source.loop = true;
            
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.05, this.audioContext.currentTime + 0.01);
            gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + 0.4);
            
            source.connect(gainNode);
            this.connectEffectsChain(gainNode);
            
            source.start();
            source.stop(this.audioContext.currentTime + 0.4);
            
            index++;
        };
        
        playWavetable();
        this.intervalId = setInterval(playWavetable, 200 / this.params.speed);
    }
    
    generateNoiseAudio(dataValues) {
        // Generador de ruido modulado por datos
        let index = 0;
        
        const createNoise = () => {
            if (!this.isPlaying || index >= dataValues.length) {
                this.stop();
                return;
            }
            
            const bufferSize = 1024;
            const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
            const data = buffer.getChannelData(0);
            
            // Generar ruido filtrado por datos
            for (let i = 0; i < bufferSize; i++) {
                const noiseValue = Math.random() * 2 - 1;
                const dataModulation = (dataValues[index] % 256) / 256;
                data[i] = noiseValue * dataModulation;
            }
            
            const source = this.audioContext.createBufferSource();
            const gainNode = this.audioContext.createGain();
            
            source.buffer = buffer;
            
            gainNode.gain.setValueAtTime(0, this.audioContext.currentTime);
            gainNode.gain.linearRampToValueAtTime(0.1, this.audioContext.currentTime + 0.01);
            gainNode.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.1);
            
            source.connect(gainNode);
            this.connectEffectsChain(gainNode);
            
            source.start();
            
            index++;
        };
        
        createNoise();
        this.intervalId = setInterval(createNoise, 80 / this.params.speed);
    }
    
    connectEffectsChain(inputNode) {
        let currentNode = inputNode;
        
        // Aplicar overdrive si está habilitado
        if (document.getElementById('overdriveEnable').checked) {
            currentNode.connect(this.effectsChain.overdrive);
            currentNode = this.effectsChain.overdrive;
        }
        
        // Aplicar filtro si está habilitado
        if (document.getElementById('filterEnable').checked) {
            currentNode.connect(this.effectsChain.filter);
            currentNode = this.effectsChain.filter;
        }
        
        // Aplicar flanger si está habilitado
        if (document.getElementById('flangerEnable').checked) {
            // Dry signal
            currentNode.connect(this.effectsChain.flanger.dry);
            this.effectsChain.flanger.dry.connect(this.masterGain);
            
            // Wet signal (con flanger)
            currentNode.connect(this.effectsChain.flanger.delay);
            this.effectsChain.flanger.wet.connect(this.masterGain);
            
            currentNode = this.effectsChain.flanger.delay;
        }
        
        // Aplicar delay si está habilitado
        if (document.getElementById('delayEnable').checked) {
            // Dry signal
            currentNode.connect(this.effectsChain.delay.dry);
            this.effectsChain.delay.dry.connect(this.masterGain);
            
            // Wet signal
            currentNode.connect(this.effectsChain.delay.node);
            this.effectsChain.delay.wet.connect(this.masterGain);
        } else {
            currentNode.connect(this.masterGain);
        }
    }
    
    startRecording() {
        if (this.isRecording) {
            this.stopRecording();
            return;
        }
        
        this.isRecording = true;
        this.recordedChunks = [];
        
        try {
            // Reanudar audio context si está suspendido
            if (this.audioContext.state === 'suspended') {
                this.audioContext.resume();
            }
            
            // Configurar MediaRecorder
            this.mediaRecorder = new MediaRecorder(this.recordingStream, {
                mimeType: 'audio/webm;codecs=opus'
            });
            
            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedChunks.push(event.data);
                }
            };
            
            this.mediaRecorder.onstop = () => {
                this.generateRecordingWAV();
            };
            
            // Iniciar grabación
            this.mediaRecorder.start(100); // Capturar cada 100ms
            
            // Actualizar interfaz
            const recordBtn = document.getElementById('recordBtn');
            recordBtn.textContent = recordBtn.getAttribute('data-es') === '🔴 Grabar' ? '⏹ Parar Grabación' : '⏹ Stop Recording';
            recordBtn.style.background = '#ff4444';
            recordBtn.style.color = '#ffffff';
            
            console.log('Grabación iniciada');
            
        } catch (error) {
            console.error('Error iniciando grabación:', error);
            alert('Error al iniciar grabación: ' + error.message);
            this.isRecording = false;
        }
    }
    
    stopRecording() {
        if (!this.isRecording || !this.mediaRecorder) return;
        
        this.isRecording = false;
        
        // Detener MediaRecorder
        if (this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }
        
        // Restaurar interfaz
        const recordBtn = document.getElementById('recordBtn');
        recordBtn.textContent = recordBtn.getAttribute('data-es') || '🔴 Grabar';
        recordBtn.style.background = '';
        recordBtn.style.color = '';
        
        console.log('Grabación detenida');
    }
    
    async generateRecordingWAV() {
        if (this.recordedChunks.length === 0) {
            alert('No hay datos de grabación');
            return;
        }
        
        try {
            // Crear blob desde chunks grabados
            const recordedBlob = new Blob(this.recordedChunks, { type: 'audio/webm' });
            
            // Convertir webm a WAV usando AudioContext
            const arrayBuffer = await recordedBlob.arrayBuffer();
            const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
            
            // Generar WAV
            const wavBlob = this.audioBufferToWAV(audioBuffer);
            
            // Descargar
            const url = URL.createObjectURL(wavBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `jynt_recording_${Date.now()}.wav`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            
            console.log('Grabación descargada como WAV');
            
        } catch (error) {
            console.error('Error procesando grabación:', error);
            alert('Error al procesar grabación: ' + error.message);
        }
    }
    

    
    audioBufferToWAV(buffer) {
        const length = buffer.length;
        const arrayBuffer = new ArrayBuffer(44 + length * 2);
        const view = new DataView(arrayBuffer);
        
        // WAV header
        const writeString = (offset, string) => {
            for (let i = 0; i < string.length; i++) {
                view.setUint8(offset + i, string.charCodeAt(i));
            }
        };
        
        writeString(0, 'RIFF');
        view.setUint32(4, 36 + length * 2, true);
        writeString(8, 'WAVE');
        writeString(12, 'fmt ');
        view.setUint32(16, 16, true);
        view.setUint16(20, 1, true);
        view.setUint16(22, 1, true);
        view.setUint32(24, this.sampleRate, true);
        view.setUint32(28, this.sampleRate * 2, true);
        view.setUint16(32, 2, true);
        view.setUint16(34, 16, true);
        writeString(36, 'data');
        view.setUint32(40, length * 2, true);
        
        // Audio data
        const channelData = buffer.getChannelData(0);
        let offset = 44;
        for (let i = 0; i < length; i++) {
            const sample = Math.max(-1, Math.min(1, channelData[i]));
            view.setInt16(offset, sample * 0x7FFF, true);
            offset += 2;
        }
        
        return new Blob([arrayBuffer], { type: 'audio/wav' });
    }
    

    
    async renderImageFromRawData() {
        try {
            const canvas = document.getElementById('imagePreview');
            if (!canvas) {
                console.error('Canvas imagePreview no encontrado');
                return;
            }
            
            const ctx = canvas.getContext('2d');
            
            // Usar el ArrayBuffer completo guardado, no el texto del editor
            if (!this.imageArrayBuffer) {
                console.error('No hay ArrayBuffer de imagen guardado');
                return;
            }
            
            console.log('Usando ArrayBuffer completo:', this.imageArrayBuffer.byteLength, 'bytes');
            
            // Crear blob desde el ArrayBuffer completo
            const blob = new Blob([this.imageArrayBuffer], { type: this.currentFile.type });
            const url = URL.createObjectURL(blob);
            
            console.log('Blob creado:', blob.size, 'bytes, tipo:', this.currentFile.type);
            
            // Cargar imagen
            const img = new Image();
            img.onload = () => {
                console.log('Imagen cargada:', img.width, 'x', img.height);
                
                // Ajustar tamaño del canvas manteniendo aspect ratio
                const maxWidth = canvas.parentElement.clientWidth || 600;
                const scale = maxWidth / img.width;
                canvas.width = img.width;
                canvas.height = img.height;
                canvas.style.width = maxWidth + 'px';
                canvas.style.height = (img.height * scale) + 'px';
                
                console.log('Canvas configurado:', canvas.width, 'x', canvas.height);
                
                // Dibujar imagen
                ctx.drawImage(img, 0, 0);
                
                // Mostrar canvas
                canvas.style.display = 'block';
                
                console.log('Imagen renderizada correctamente');
                
                // Limpiar URL
                URL.revokeObjectURL(url);
            };
            
            img.onerror = (e) => {
                console.error('Error cargando imagen desde raw data:', e);
                console.error('URL del blob:', url);
                console.error('Tipo de archivo:', this.currentFile.type);
                canvas.style.display = 'none';
                URL.revokeObjectURL(url);
            };
            
            img.src = url;
            
        } catch (error) {
            console.error('Error renderizando imagen:', error);
            document.getElementById('imagePreview').style.display = 'none';
        }
    }
    
    rawDataTextToBytes(rawDataText) {
        const bytes = [];
        
        // El formato del editor es: "00000000: hex hex hex | dec dec dec | ascii"
        // Necesitamos extraer los valores hexadecimales
        const lines = rawDataText.split('\n');
        
        for (const line of lines) {
            // Buscar la parte hexadecimal (después de ":" y antes del primer "|")
            const hexMatch = line.match(/:\s*([0-9a-f\s]+)\s*\|/i);
            if (hexMatch) {
                const hexValues = hexMatch[1].trim().split(/\s+/);
                for (const hex of hexValues) {
                    if (hex.length > 0) {
                        const byte = parseInt(hex, 16);
                        if (!isNaN(byte)) {
                            bytes.push(byte);
                        }
                    }
                }
            }
        }
        
        return new Uint8Array(bytes);
    }
    
    clearData() {
        document.getElementById('rawDataEditor').value = '';
        this.rawData = '';
        this.stop();
        
        // Ocultar imagen si existe
        document.getElementById('imagePreview').style.display = 'none';
        this.isImageFile = false;
        this.currentFile = null;
        
        // Detener grabación si está activa
        if (this.isRecording) {
            this.stopRecording();
        }
    }
    
    randomizeData() {
        const randomData = [];
        for (let i = 0; i < 100; i++) {
            randomData.push(Math.floor(Math.random() * 256));
        }
        
        const randomString = randomData.map((n, i) => {
            if (i % 8 === 0) return '\n' + n;
            return n;
        }).join(' ');
        
        document.getElementById('rawDataEditor').value = randomString;
        this.rawData = randomString;
    }
    
    downloadMIDI() {
        // Obtener datos del textarea
        const textareaData = document.getElementById('rawDataEditor').value;
        const dataToUse = this.rawData || textareaData;
        
        if (!dataToUse || dataToUse.trim() === '') {
            alert('No hay datos para generar MIDI. Escribe números o carga un archivo.');
            return;
        }
        
        // Convertir raw data a valores numéricos
        const dataValues = this.rawDataToNumbers();
        
        if (dataValues.length === 0) {
            alert('No se pueden extraer datos numéricos del contenido');
            return;
        }
        
        // Generar archivo MIDI
        const midiFile = this.generateMIDIFile(dataValues);
        
        // Descargar
        const blob = new Blob([midiFile], { type: 'audio/midi' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `jynt_${Date.now()}.mid`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        
        console.log('Archivo MIDI descargado');
    }
    
    generateMIDIFile(dataValues) {
        // Generar archivo MIDI estándar (formato SMF)
        const track = this.createMIDITrack(dataValues);
        const header = this.createMIDIHeader(1, track.length);
        
        // Combinar header y track
        const midiData = new Uint8Array(header.length + track.length);
        midiData.set(header, 0);
        midiData.set(track, header.length);
        
        return midiData;
    }
    
    createMIDIHeader(numTracks, trackLength) {
        // Header chunk MIDI: MThd
        const header = new Uint8Array(14);
        
        // "MThd" - Chunk type
        header[0] = 0x4D; // M
        header[1] = 0x54; // T
        header[2] = 0x68; // h
        header[3] = 0x64; // d
        
        // Header length (siempre 6)
        header[4] = 0x00;
        header[5] = 0x00;
        header[6] = 0x00;
        header[7] = 0x06;
        
        // Format type (0 = single track, 1 = multiple tracks)
        header[8] = 0x00;
        header[9] = 0x00;
        
        // Number of tracks
        header[10] = 0x00;
        header[11] = 0x01;
        
        // Time division (ticks per quarter note) - 480 ticks
        header[12] = 0x01;
        header[13] = 0xE0;
        
        return header;
    }
    
    createMIDITrack(dataValues) {
        const events = [];
        
        // Tempo: 120 BPM
        events.push(...this.createTempoEvent(120));
        
        // Convertir datos a notas MIDI
        let time = 0;
        const ticksPerNote = 240; // Duración de cada nota
        
        for (let i = 0; i < Math.min(dataValues.length, 500); i++) {
            const value = dataValues[i];
            
            // Mapear valor a nota MIDI (0-127)
            const note = (value % 88) + 21; // Rango de piano: A0 (21) a C8 (108)
            
            // Mapear valor a velocidad (40-127)
            const velocity = Math.floor((value % 88) + 40);
            
            // Mapear valor a canal MIDI (0-15)
            const channel = value % 16;
            
            // Note On
            events.push(...this.createNoteEvent(time, 0x90 | channel, note, velocity));
            
            // Note Off
            events.push(...this.createNoteEvent(time + ticksPerNote, 0x80 | channel, note, 0));
            
            time += ticksPerNote;
        }
        
        // End of track
        events.push(...this.createEndOfTrackEvent(time));
        
        // Crear track chunk
        const trackData = new Uint8Array(events);
        const track = new Uint8Array(8 + trackData.length);
        
        // "MTrk" - Track chunk type
        track[0] = 0x4D; // M
        track[1] = 0x54; // T
        track[2] = 0x72; // r
        track[3] = 0x6B; // k
        
        // Track length
        const length = trackData.length;
        track[4] = (length >> 24) & 0xFF;
        track[5] = (length >> 16) & 0xFF;
        track[6] = (length >> 8) & 0xFF;
        track[7] = length & 0xFF;
        
        // Track data
        track.set(trackData, 8);
        
        return track;
    }
    
    createTempoEvent(bpm) {
        // Tempo en microsegundos por quarter note
        const microsecondsPerQuarter = Math.floor(60000000 / bpm);
        
        return [
            0x00, // Delta time
            0xFF, // Meta event
            0x51, // Set tempo
            0x03, // Length
            (microsecondsPerQuarter >> 16) & 0xFF,
            (microsecondsPerQuarter >> 8) & 0xFF,
            microsecondsPerQuarter & 0xFF
        ];
    }
    
    createNoteEvent(deltaTime, status, note, velocity) {
        const deltaBytes = this.encodeVariableLength(deltaTime);
        return [...deltaBytes, status, note, velocity];
    }
    
    createEndOfTrackEvent(deltaTime) {
        const deltaBytes = this.encodeVariableLength(deltaTime);
        return [...deltaBytes, 0xFF, 0x2F, 0x00];
    }
    
    encodeVariableLength(value) {
        // Codificar tiempo delta en formato variable-length MIDI
        const bytes = [];
        
        if (value === 0) {
            return [0x00];
        }
        
        let buffer = value & 0x7F;
        
        while (value >>= 7) {
            buffer <<= 8;
            buffer |= ((value & 0x7F) | 0x80);
        }
        
        while (true) {
            bytes.push(buffer & 0xFF);
            if (buffer & 0x80) {
                buffer >>= 8;
            } else {
                break;
            }
        }
        
        return bytes;
    }
    
    // Métodos de control
    setParameter(param, value) {
        if (this.params.hasOwnProperty(param)) {
            this.params[param] = value;
            
            // Actualizar master gain si es volumen
            if (param === 'volume' && this.masterGain) {
                this.masterGain.gain.value = value;
            }
        }
    }
    
    setSynthEngine(engine) {
        this.currentSynthEngine = engine;
    }
    
    toggleEffect(effect, enabled) {
        switch (effect) {
            case 'delay':
                this.effectsChain.delay.wet.gain.value = enabled ? 0.3 : 0;
                this.effectsChain.delay.dry.gain.value = enabled ? 0.7 : 1;
                break;
            case 'reverb':
                this.effectsChain.reverb.wet.gain.value = enabled ? 0.3 : 0;
                this.effectsChain.reverb.dry.gain.value = enabled ? 0.7 : 1;
                break;
            case 'overdrive':
                // El overdrive se maneja en connectEffectsChain
                break;
            case 'bitcrush':
                this.effectsChain.bitcrush.enabled = enabled;
                break;
            case 'filter':
                // El filtro se maneja en connectEffectsChain
                break;
            case 'flanger':
                this.effectsChain.flanger.wet.gain.value = enabled ? 0.5 : 0;
                this.effectsChain.flanger.dry.gain.value = enabled ? 0.5 : 1;
                break;
        }
    }
    
    setEffectParameter(effect, param, value) {
        switch (effect) {
            case 'delay':
                if (param === 'time') {
                    this.effectsChain.delay.node.delayTime.value = value;
                } else if (param === 'feedback') {
                    this.effectsChain.delay.feedback.gain.value = value;
                }
                break;
            case 'reverb':
                if (param === 'room') {
                    // Simular room size ajustando el delay
                    this.effectsChain.reverb.input.gain.value = value;
                } else if (param === 'wet') {
                    this.effectsChain.reverb.wet.gain.value = value;
                }
                break;
            case 'overdrive':
                if (param === 'drive') {
                    this.effectsChain.overdrive.curve = this.makeDistortionCurve(value);
                }
                break;
            case 'bitcrush':
                if (param === 'bits') {
                    this.effectsChain.bitcrush.bits = value;
                } else if (param === 'sampleRate') {
                    this.effectsChain.bitcrush.sampleRate = value;
                }
                break;
            case 'filter':
                if (param === 'frequency') {
                    this.effectsChain.filter.frequency.value = value;
                } else if (param === 'Q') {
                    this.effectsChain.filter.Q.value = value;
                } else if (param === 'type') {
                    this.effectsChain.filter.type = value;
                }
                break;
            case 'flanger':
                if (param === 'speed') {
                    this.effectsChain.flanger.lfo.frequency.value = value;
                } else if (param === 'depth') {
                    this.effectsChain.flanger.lfoGain.gain.value = value;
                } else if (param === 'feedback') {
                    this.effectsChain.flanger.feedback.gain.value = value;
                }
                break;
        }
    }

    setEngineParameter(engine, param, value) {
        if (this.engineParams[engine] && this.engineParams[engine].hasOwnProperty(param)) {
            this.engineParams[engine][param] = value;
        }
    }
}

// TranslationManager se define en translations.js

// Inicializar aplicación
let jyntEngine;
let translationManager;

document.addEventListener('DOMContentLoaded', () => {
    jyntEngine = new JyntAudioEngine();
    
    // TranslationManager se inicializa en translations.js
    // Solo necesitamos esperar un poco para que esté disponible
    setTimeout(() => {
        translationManager = window.translationManager;
    }, 100);
    
    // Manejar logo
    const logo = document.getElementById('logo');
    if (logo) {
        logo.addEventListener('error', () => {
            console.log('Logo fantasmo.png no encontrado');
            // Usar un emoji como fallback si la imagen no carga
            logo.style.display = 'none';
            const fallback = document.createElement('span');
            fallback.textContent = '🎵';
            fallback.style.fontSize = '2rem';
            fallback.style.marginRight = '1rem';
            logo.parentNode.insertBefore(fallback, logo);
        });
        
        logo.addEventListener('load', () => {
            console.log('Logo fantasmo.png cargado correctamente');
        });
    }

    // === EVENT LISTENERS PARA FUNCIONALIDAD ===
    
    // File input y drag & drop
    const fileInput = document.getElementById('fileInput');
    const fileDropZone = document.getElementById('fileDropZone');
    const rawDataEditor = document.getElementById('rawDataEditor');
    
    // Click en zona de drop
    fileDropZone.addEventListener('click', () => {
        fileInput.click();
    });
    
    // Cambio de archivo
    fileInput.addEventListener('change', handleFileSelect);
    
    // Drag & drop eventos
    fileDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        fileDropZone.classList.add('drag-over');
    });
    
    fileDropZone.addEventListener('dragleave', () => {
        fileDropZone.classList.remove('drag-over');
    });
    
    fileDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        fileDropZone.classList.remove('drag-over');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect({ target: { files: files } });
        }
    });
    
    // === CONTROLES DE REPRODUCCIÓN ===
    
    document.getElementById('playBtn').addEventListener('click', () => {
        jyntEngine.play();
    });
    
    document.getElementById('stopBtn').addEventListener('click', () => {
        jyntEngine.stop();
    });
    
    document.getElementById('clearBtn').addEventListener('click', () => {
        jyntEngine.clearData();
        document.getElementById('fileInfo').style.display = 'none';
    });
    
    document.getElementById('randomizeBtn').addEventListener('click', () => {
        jyntEngine.randomizeData();
    });
    
    document.getElementById('recordBtn').addEventListener('click', () => {
        jyntEngine.startRecording();
    });
    
    document.getElementById('downloadMidiBtn').addEventListener('click', () => {
        jyntEngine.downloadMIDI();
    });
    
    // === CONTROLES DE SÍNTESIS ===
    
    // Función para cambiar controles dinámicos
    function updateEngineControls(engine) {
        // Ocultar todos los controles
        document.querySelectorAll('.engine-controls').forEach(el => el.style.display = 'none');
        
        // Mostrar solo los controles del motor actual
        const controlsId = engine + 'Controls';
        const controlsEl = document.getElementById(controlsId);
        if (controlsEl) {
            controlsEl.style.display = 'block';
        }
    }
    
    document.getElementById('synthEngine').addEventListener('change', (e) => {
        jyntEngine.setSynthEngine(e.target.value);
        updateEngineControls(e.target.value);
    });
    
    // Event listeners para controles de Oscilador
    document.getElementById('oscWaveform').addEventListener('change', (e) => {
        jyntEngine.setEngineParameter('oscillator', 'waveform', e.target.value);
    });
    
    document.getElementById('oscDetune').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('oscillator', 'detune', parseFloat(e.target.value));
        document.getElementById('oscDetuneValue').textContent = e.target.value;
    });
    
    // Event listeners para controles de Granular
    document.getElementById('grainSize').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('granular', 'grainSize', parseFloat(e.target.value));
        document.getElementById('grainSizeValue').textContent = e.target.value;
    });
    
    document.getElementById('grainDensity').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('granular', 'grainDensity', parseFloat(e.target.value));
        document.getElementById('grainDensityValue').textContent = e.target.value;
    });
    
    // Event listeners para controles de FM
    document.getElementById('fmModIndex').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('fm', 'modIndex', parseFloat(e.target.value));
        document.getElementById('fmModIndexValue').textContent = e.target.value;
    });
    
    document.getElementById('fmRatio').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('fm', 'ratio', parseFloat(e.target.value));
        document.getElementById('fmRatioValue').textContent = e.target.value;
    });
    
    // Event listeners para controles de Wavetable
    document.getElementById('wavePosition').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('wavetable', 'position', parseFloat(e.target.value));
        document.getElementById('wavePositionValue').textContent = e.target.value;
    });
    
    document.getElementById('waveInterpolation').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('wavetable', 'interpolation', parseFloat(e.target.value));
        document.getElementById('waveInterpolationValue').textContent = e.target.value;
    });
    
    // Event listeners para controles de Noise
    document.getElementById('noiseType').addEventListener('change', (e) => {
        jyntEngine.setEngineParameter('noise', 'type', e.target.value);
    });
    
    document.getElementById('noiseFilter').addEventListener('input', (e) => {
        jyntEngine.setEngineParameter('noise', 'filter', parseFloat(e.target.value));
        document.getElementById('noiseFilterValue').textContent = e.target.value;
    });
    
    // Sliders de parámetros
    document.getElementById('volumeSlider').addEventListener('input', (e) => {
        jyntEngine.setParameter('volume', parseFloat(e.target.value));
        document.getElementById('volumeValue').textContent = e.target.value;
    });
    
    document.getElementById('speedSlider').addEventListener('input', (e) => {
        jyntEngine.setParameter('speed', parseFloat(e.target.value));
        document.getElementById('speedValue').textContent = e.target.value;
    });
    
    document.getElementById('pitchSlider').addEventListener('input', (e) => {
        jyntEngine.setParameter('pitch', parseFloat(e.target.value));
        document.getElementById('pitchValue').textContent = e.target.value;
    });
    
    // === EFECTOS DE AUDIO ===
    
    // Delay
    document.getElementById('delayEnable').addEventListener('change', (e) => {
        jyntEngine.toggleEffect('delay', e.target.checked);
    });
    
    document.getElementById('delayTime').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('delay', 'time', parseFloat(e.target.value));
        document.getElementById('delayTimeValue').textContent = e.target.value;
    });
    
    document.getElementById('delayFeedback').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('delay', 'feedback', parseFloat(e.target.value));
        document.getElementById('delayFeedbackValue').textContent = e.target.value;
    });
    
    // Reverb
    document.getElementById('reverbEnable').addEventListener('change', (e) => {
        jyntEngine.toggleEffect('reverb', e.target.checked);
    });
    
    document.getElementById('reverbRoom').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('reverb', 'room', parseFloat(e.target.value));
        document.getElementById('reverbRoomValue').textContent = e.target.value;
    });
    
    document.getElementById('reverbWet').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('reverb', 'wet', parseFloat(e.target.value));
        document.getElementById('reverbWetValue').textContent = e.target.value;
    });
    
    // Overdrive
    document.getElementById('overdriveEnable').addEventListener('change', (e) => {
        jyntEngine.toggleEffect('overdrive', e.target.checked);
    });
    
    document.getElementById('overdriveDrive').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('overdrive', 'drive', parseFloat(e.target.value));
        document.getElementById('overdriveDriveValue').textContent = e.target.value;
    });
    
    // Filter
    document.getElementById('filterEnable').addEventListener('change', (e) => {
        jyntEngine.toggleEffect('filter', e.target.checked);
    });
    
    document.getElementById('filterType').addEventListener('change', (e) => {
        jyntEngine.setEffectParameter('filter', 'type', e.target.value);
    });
    
    document.getElementById('filterFreq').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('filter', 'frequency', parseFloat(e.target.value));
        document.getElementById('filterFreqValue').textContent = e.target.value;
    });
    
    document.getElementById('filterQ').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('filter', 'Q', parseFloat(e.target.value));
        document.getElementById('filterQValue').textContent = e.target.value;
    });
    
    // Flanger
    document.getElementById('flangerEnable').addEventListener('change', (e) => {
        jyntEngine.toggleEffect('flanger', e.target.checked);
    });
    
    document.getElementById('flangerSpeed').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('flanger', 'speed', parseFloat(e.target.value));
        document.getElementById('flangerSpeedValue').textContent = e.target.value;
    });
    
    document.getElementById('flangerDepth').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('flanger', 'depth', parseFloat(e.target.value));
        document.getElementById('flangerDepthValue').textContent = parseFloat(e.target.value).toFixed(3);
    });
    
    document.getElementById('flangerFeedback').addEventListener('input', (e) => {
        jyntEngine.setEffectParameter('flanger', 'feedback', parseFloat(e.target.value));
        document.getElementById('flangerFeedbackValue').textContent = e.target.value;
    });
});

// === FUNCIONES AUXILIARES ===

function handleFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    // Usar el método de la clase JyntAudioEngine
    jyntEngine.handleFileSelect(file);
} 
