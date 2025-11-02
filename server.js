// --- 1. Importar Bibliotecas ---
const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const cors = require('cors');

// --- 2. Configuración Inicial ---
const app = express();
app.use(express.json()); // Permite al servidor entender JSON

// Configuración de CORS: ¡MUY IMPORTANTE!
// Aquí le dices al servidor que SÓLO acepte peticiones de tu app.
const corsOptions = {
    origin: 'https://rutaskoox.vercel.app', // ⬅️ ¡PONE AQUÍ LA URL DE TU APP!
    optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

const server = http.createServer(app);
const io = new Server(server, {
    cors: corsOptions // Permite a Socket.IO aceptar la conexión
});

const PORT = process.env.PORT || 3000;

// --- 3. La "Base de Datos" en Memoria ---
// (Para un proyecto real, usarías una base de datos como Redis o MongoDB)
const reportesRecientes = {}; // ej: { "Koox 10": [timestamp1, timestamp2] }

const LIMITE_REPORTES = 3; // 3 reportes
const TIEMPO_LIMITE_MS = 5 * 60 * 1000; // 5 minutos

// --- 4. La API para Recibir Reportes ---
app.post('/api/reporte', (req, res) => {
    const { tipo, rutaId, coordenadas } = req.body;

    if (!tipo || !rutaId) {
        return res.status(400).send({ mensaje: 'Faltan datos (tipo o rutaId).' });
    }

    console.log(`[REPORTE RECIBIDO] Ruta: ${rutaId}, Tipo: ${tipo}`);

    // --- 5. La "Inteligencia" de Verificación ---
    
    // 1. Limpiar reportes viejos (más de 5 min) para esta ruta
    const ahora = Date.now();
    if (!reportesRecientes[rutaId]) {
        reportesRecientes[rutaId] = [];
    }
    reportesRecientes[rutaId] = reportesRecientes[rutaId].filter(timestamp => 
        (ahora - timestamp) < TIEMPO_LIMITE_MS
    );

    // 2. Añadir el nuevo reporte
    reportesRecientes[rutaId].push(ahora);
    
    console.log(`Estado de reportes para [${rutaId}]: ${reportesRecientes[rutaId].length} / ${LIMITE_REPORTES}`);

    // 3. ¿Tenemos suficientes reportes para verificar el incidente?
    if (reportesRecientes[rutaId].length >= LIMITE_REPORTES) {
        console.log(`¡INCIDENTE VERIFICADO PARA ${rutaId}! Transmitiendo alerta...`);
        
        // ¡SÍ! Transmitir la alerta a TODOS los usuarios conectados
        const mensaje = `⚠️ ALERTA: Varios usuarios reportan "${tipo.replace('_', ' ')}" en la ruta ${rutaId}.`;
        
        io.emit('NUEVO_INCIDENTE', {
            rutaId: rutaId,
            mensaje: mensaje
        });

        // Limpiamos los reportes para no spamear
        reportesRecientes[rutaId] = [];
    }

    // 4. Responder al usuario que envió el reporte
    res.status(200).send({ mensaje: 'Reporte recibido. ¡Gracias!' });
});

// --- 6. Conexión de Socket.IO ---
io.on('connection', (socket) => {
    console.log(`[NUEVO USUARIO] Un usuario se conectó: ${socket.id}`);
    
    socket.on('disconnect', () => {
        console.log(`[USUARIO DESCONECTADO] ${socket.id}`);
    });
});

// --- 7. Iniciar el Servidor ---
server.listen(PORT, () => {
    console.log(`Servidor de Alertas Koox escuchando en el puerto ${PORT}`);
});