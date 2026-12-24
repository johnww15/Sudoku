import { describe, expect, it } from 'vitest';
import { withVerifiedSsl } from './db';

describe('withVerifiedSsl', () => {
  it('upgrades sslmode=require to verify-full', () => {
    expect(withVerifiedSsl('postgresql://u:p@h/db?sslmode=require')).toBe(
      'postgresql://u:p@h/db?sslmode=verify-full',
    );
    expect(withVerifiedSsl('postgresql://u:p@h/db?sslmode=require&channel_binding=require')).toBe(
      'postgresql://u:p@h/db?sslmode=verify-full&channel_binding=require',
    );
  });

  it('leaves other settings alone', () => {
    const url = 'postgresql://u:p@h/db?sslmode=verify-ca';
    expect(withVerifiedSsl(url)).toBe(url);
    expect(withVerifiedSsl('postgresql://u:p@h/db')).toBe('postgresql://u:p@h/db');
  });
});
