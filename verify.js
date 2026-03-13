const http = require('http');

const post = (path, data) => {
    return new Promise((resolve, reject) => {
        const postData = JSON.stringify(data);
        const options = {
            hostname: 'localhost',
            port: 8080,
            path: path,
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(postData)
            }
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', (chunk) => body += chunk);
            res.on('end', () => resolve({ statusCode: res.statusCode, body }));
        });

        req.on('error', (e) => reject(e));
        req.write(postData);
        req.end();
    });
};

const runTests = async () => {
    try {
        console.log('Testing Subscribe...');
        const subRes = await post('/api/events/channels/subscribe', { userId: 1, channel: 'test-channel' });
        console.log('Subscribe Result:', subRes.statusCode, subRes.body);

        console.log('Testing Publish...');
        const pubRes = await post('/api/events/publish', { channel: 'test-channel', eventType: 'TEST_EVENT', payload: { message: 'hello' } });
        console.log('Publish Result:', pubRes.statusCode, pubRes.body);

        console.log('Tests complete.');
    } catch (err) {
        console.error('Test failed:', err);
    }
};

runTests();
