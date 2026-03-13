const http = require('http');

// 1. Subscribe user 1
const req1 = http.request('http://localhost:8080/api/events/channels/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
}, (res) => {
    res.on('data', d => console.log('Sub:', d.toString()));
    res.on('end', () => {
        // 2. Connect to SSE
        console.log('Connecting to SSE...');
        const sseReq = http.request('http://localhost:8080/api/events/stream?userId=1&channels=notifications,alerts', {
            method: 'GET',
            headers: { 'Accept': 'text/event-stream' }
        }, (sseRes) => {
            console.log('SSE status:', sseRes.statusCode);
            sseRes.on('data', chunk => {
                console.log('SSE Data:', chunk.toString());
            });

            // 3. Publish an event after 1s
            setTimeout(() => {
                const pubReq = http.request('http://localhost:8080/api/events/publish', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' }
                }, (res) => {
                    console.log('Pub status:', res.statusCode);
                });
                pubReq.write(JSON.stringify({ channel: 'notifications', eventType: 'TEST', payload: { ping: 'pong' } }));
                pubReq.end();
            }, 1000);

            // End SSE after 3s
            setTimeout(() => sseReq.abort(), 3000);
        });
        sseReq.end();
    });
});

req1.write(JSON.stringify({ userId: 1, channel: 'notifications' }));
req1.end();
