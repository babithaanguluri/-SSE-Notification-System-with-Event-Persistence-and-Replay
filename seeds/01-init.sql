-- 01-init.sql
CREATE TABLE IF NOT EXISTS events (
    id BIGSERIAL PRIMARY KEY,
    channel VARCHAR(255) NOT NULL,
    event_type VARCHAR(255) NOT NULL,
    payload JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

-- Indexes for performance on replay and streaming queries
CREATE INDEX IF NOT EXISTS idx_events_channel_id ON events (channel, id);

CREATE TABLE IF NOT EXISTS user_subscriptions (
    user_id INTEGER NOT NULL,
    channel VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, channel)
);

-- Seed Data
INSERT INTO user_subscriptions (user_id, channel) VALUES 
(1, 'news'),
(1, 'alerts'),
(2, 'news')
ON CONFLICT DO NOTHING;

INSERT INTO events (channel, event_type, payload) VALUES
('news', 'breaking', '{"title": "Welcome to SSE", "content": "First news item"}'),
('news', 'update', '{"title": "SSE Update 1", "content": "Second news item"}'),
('alerts', 'system', '{"level": "info", "message": "System starting up"}')
;
