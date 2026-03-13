const http = require('http');

async function verifyHeartbeat() {
    console.log('--- Verifying Req 9: Heartbeat (35s test) ---');

    // Subscribe
    await new Promise(resolve => {
        const req = http.request('http://localhost:8080/api/events/channels/subscribe', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }
        }, resolve);
        req.write(JSON.stringify({ userId: 9, channel: 'hb-channel' }));
        req.end();
    });

    let heartbeatReceived = false;

    // Connect to SSE
    const req = http.request('http://localhost:8080/api/events/stream?userId=9&channels=hb-channel', {
        method: 'GET'
    }, (res) => {
        res.on('data', chunk => {
            const data = chunk.toString();
            console.log('Received:', data.trim());
            if (data.includes(': heartbeat')) {
                heartbeatReceived = true;
                console.log('✅ Heartbeat received successfully!');
                req.destroy();
            }
        });
    });

    req.end();

    return new Promise(resolve => {
        setTimeout(() => {
            req.destroy();
            if (!heartbeatReceived) {
                console.error('❌ Failed: No heartbeat received after 35 seconds');
                resolve(false);
            } else {
                resolve(true);
            }
        }, 35000);
    });
}

verifyHeartbeat().then(success => process.exit(success ? 0 : 1));
