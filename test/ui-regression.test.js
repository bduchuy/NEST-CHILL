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

test('order editor supports full-order image review and existing-order editing', () => {
  assert.match(html, /id="orderEditorDialog"/);
  assert.match(html, /function oeOpenImport\(result\)/);
  assert.match(html, /function oeOpenExisting\(group\)/);
  assert.match(html, /function oeSaveAll\(\)/);
  assert.match(html, /data-edit-order=/);
  assert.match(html, /Lưu toàn bộ đơn/);
});

test('order editor preserves existing line identity and status while saving the whole order', () => {
  assert.match(html, /orderId:old\?old\.orderId\|\|orderId:orderId/);
  assert.match(html, /createdAt:old\?old\.createdAt:stamp\+index/);
  assert.match(html, /old\.unitPrice!=null&&Number\.isFinite\(Number\(old\.unitPrice\)\)/);
  assert.match(html, /if\(!old\)\{rec\.status='Mới';rec\.statusLocked=false\}/);
  assert.match(html, /batch\.set\(store\.doc\(rec\.id\),data\)/);
  assert.match(html, /batch\.delete\(store\.doc\(l\.id\)\)/);
  assert.match(html, /localStorage\.setItem\(LS,JSON\.stringify\(next\)\)/);
});

test('order editor exposes add, duplicate, remove and validation for every item row', () => {
  assert.match(html, /id="oeAddLine"/);
  assert.match(html, /data-row-duplicate/);
  assert.match(html, /data-row-remove/);
  assert.match(html, /Number\(row\.qty\)>9999/);
  assert.match(html, /vui lòng kiểm tra tên món, size và số lượng/);
});

test('all inline JavaScript blocks remain syntactically valid', () => {
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  assert.ok(scripts.length > 0, 'expected inline scripts');
  scripts.forEach((match, index) => {
    new vm.Script(match[1], { filename: 'index.html:inline-script-' + index });
  });
});

test('audit and print histories sync across devices when cloud storage is available and retain local fallback', () => {
  assert.match(html, /function initLogSync\(db\)/);
  assert.match(html, /db\.collection\('audit_history'\)/);
  assert.match(html, /db\.collection\('print_history'\)/);
  assert.match(html, /collection\.onSnapshot\(/);
  assert.match(html, /collection\.doc\(row\.id\)\.set\(row\)/);
  assert.match(html, /Lưu cục bộ trên thiết bị này/);
  assert.match(html, /Đồng bộ cloud giữa các thiết bị/);
});
