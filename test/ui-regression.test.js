'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const test = require('node:test');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('audit history panel is compact when collapsed and readable when expanded', () => {
  assert.match(html, /<details class="card audit-history-card"[^>]*>/);
  assert.match(html, /\.audit-history-card\{padding:4px 12px/);
  assert.match(html, /\.audit-history-card>summary\{padding:4px 0!important/);
  assert.match(html, /\.audit-history-card\[open\]\{padding:10px 12px/);
  assert.match(html, /id="auditHistory"/);
});

test('menu admin supports live search without removing existing edit/save/import controls', () => {
  assert.match(html, /id="menuSearch" type="search"/);
  assert.match(html, /\$\('menuSearch'\)\.addEventListener\('input',renderMenuAdmin\)/);
  assert.match(html, /data-menu-edit=/);
  assert.match(html, /\$\('menuSave'\)\.onclick=function\(\)/);
  assert.match(html, /id="btnImportMenuImage"/);
  assert.match(html, /id="menuImageInput"/);
  assert.match(html, /Không tìm thấy món phù hợp/);
});

test('all inline JavaScript blocks remain syntactically valid', () => {
  const scripts = [...html.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script>/gi)];
  assert.ok(scripts.length > 0, 'expected inline scripts');
  scripts.forEach((match, index) => {
    new vm.Script(match[1], { filename: 'index.html:inline-script-' + index });
  });
});
