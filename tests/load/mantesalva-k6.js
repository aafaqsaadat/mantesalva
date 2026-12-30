import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '15s', target: 50 },
    { duration: '20s', target: 200 },
    { duration: '20s', target: 500 },
    { duration: '15s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
};

export default function () {
  const res = http.get(__ENV.BASE_URL || 'https://mantesalva.vercel.app/', {
    headers: { 'X-Load-Test': 'mantesalva-k6-500' },
  });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'not rate-limited (429)': (r) => r.status !== 429,
    'body is not empty': (r) => r.body && r.body.length > 0,
  });

  sleep(1);
}
