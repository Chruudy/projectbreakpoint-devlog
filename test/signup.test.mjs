import { it } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, renderPage } from '../lib/render.mjs';
import { renderSignup } from '../lib/signup.mjs';

const page = (signupUrl) => renderPage({ site: { name: 'A', tagline: 'B', baseUrl: 'https://x.io/', signupUrl }, updates: [] });

it('shows the tester form only when it has somewhere to send', () => {
  assert.ok(!page(undefined).includes('<form'));
  assert.ok(page('https://form.test/abc').includes('<form action="https://form.test/abc" method="post">'));
});
it('refuses an address that is not https', () => assert.throws(() => renderSignup('http://form.test', escapeHtml)));
