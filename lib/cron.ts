import { config } from './config';

export function authorizeCron(request: Request) {
  if (!config.cronSecret) return process.env.NODE_ENV !== 'production';
  return request.headers.get('authorization') === `Bearer ${config.cronSecret}`;
}
