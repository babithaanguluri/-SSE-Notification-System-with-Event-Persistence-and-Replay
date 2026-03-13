const http = require('http');

async function test() {
    console.log('1. Subscribing user...');
    const subReq = http.request('http://localhost:8080/api/events/channels/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
    }, (res) => {
        res.resume();
        res.on('end', () => {
            console.log('Subscribed, status:', res.statusCode);

            console.log('2. Connecting to SSE stream...');
            const sseReq = http.request('http://localhost:8080/api/events/stream?userId=1&channels=test-stream-channel', {
                method: 'GET'
            }, (sseRes) => {
                console.log('SSE Headers:', sseRes.headers);

                let receivedEvent = false;
                sseRes.on('data', chunk => {
                    const data = chunk.toString();
                    console.log('SSE Data:', data);
                    if (data.includes('TEST_EVENT')) {
                        receivedEvent = true;
                        console.log('Event received successfully!');
                        process.exit(0);
                    }
                });

                setTimeout(() => {
                    console.log('3. Publishing event...');
                    const pubReq = http.request('http://localhost:8080/api/events/publish', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' }
                    });
                    pubReq.write(JSON.stringify({
                        channel: 'test-stream-channel',
                        eventType: 'TEST_EVENT',
                        payload: { message: 'hello world' }
                    }));
                    pubReq.end();
                }, 1000);

                setTimeout(() => {
                    if (!receivedEvent) {
                        console.error('Failed to receive event within timeout');
                        process.exit(1);
                    }
                }, 4000);
            });
            sseReq.end();
        });
    });

    subReq.write(JSON.stringify({ userId: 1, channel: 'test-stream-channel' }));
    subReq.end();
}

test();
