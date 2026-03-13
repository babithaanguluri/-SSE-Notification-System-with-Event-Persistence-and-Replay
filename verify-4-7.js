const http = require('http');

const API_BASE = 'http://localhost:8080/api/events';

async function request(path, method = 'GET', body = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const url = `${API_BASE}${path}`;
        const options = {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const req = http.request(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                let json = null;
                try { json = data ? JSON.parse(data) : null; } catch (e) { }
                resolve({ statusCode: res.statusCode, body: json, rawBody: data });
            });
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
}

async function verify() {
    console.log('--- Verifying Req 5: Publish ---');
    const pubRes = await request('/publish', 'POST', {
        channel: 'test-channel',
        eventType: 'SYSTEM_ALERT',
        payload: { message: 'hello' }
    });
    console.log('Publish Status:', pubRes.statusCode); // Expect 202
    if (pubRes.statusCode !== 202) {
        console.error('❌ Req 5 Failed: Status is not 202');
    } else {
        console.log('✅ Req 5 Pass (Status 202)');
    }

    console.log('\n--- Verifying Req 6: Subscribe ---');
    const subRes = await request('/channels/subscribe', 'POST', {
        userId: 1,
        channel: 'alerts-test'
    });
    console.log('Subscribe Result:', subRes.statusCode, subRes.body);
    if (subRes.statusCode === 201 && subRes.body.status === 'subscribed' && subRes.body.userId === 1 && subRes.body.channel === 'alerts-test') {
        console.log('✅ Req 6 Pass (Status 201 and correct schema)');
    } else {
        console.error('❌ Req 6 Failed');
    }

    console.log('\n--- Verifying Req 7: Unsubscribe ---');
    const unsubRes = await request('/channels/unsubscribe', 'POST', {
        userId: 1,
        channel: 'alerts-test'
    });
    console.log('Unsubscribe Result:', unsubRes.statusCode, unsubRes.body);
    if (unsubRes.statusCode === 200 && unsubRes.body.status === 'unsubscribed') {
        console.log('✅ Req 7 Pass (Status 200 and correct schema)');
    } else {
        console.error('❌ Req 7 Failed');
    }
}

verify();
