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

test('order data model creates parent headers with stable internal identity and child item references', () => {
  assert.match(html, /function orderModelDocId\(l\)/);
  assert.match(html, /function buildOrderHeaders\(source\)/);
  assert.match(html, /orderId:l\.orderId\|\|id/);
  assert.match(html, /sourceCode:l\.code\|\|''/);
  assert.match(html, /sourceApp:l\.app\|\|''/);
  assert.match(html, /itemIds:\[\]/);
  assert.match(html, /schemaVersion:2/);
  assert.match(html, /ORDER_HEADERS_KEY='nest_chill_order_headers_v2'/);
  assert.match(html, /store\.firestore\.collection\('order_headers'\)/);
});

test('order status changes retain a separate history record without replacing legacy line records', () => {
  assert.match(html, /function recordOrderStatusChanges\(changed,status\)/);
  assert.match(html, /ORDER_STATUS_HISTORY_KEY='nest_chill_order_status_history_v2'/);
  assert.match(html, /from:l\.status\|\|''/);
  assert.match(html, /to:status/);
  assert.match(html, /store\.firestore\.collection\('order_status_history'\)/);
  assert.match(html, /store=db\.collection\('orders'\)/);
  assert.match(html, /syncOrderHeaders\(\);/);
});

test('JSON backup exports orders together with menu configuration and price history', () => {
  assert.match(html, /function buildBackupBundle\(orderRows\)/);
  assert.match(html, /format:'nest-chill-backup',version:2/);
  assert.match(html, /menu:menuBackupSnapshot\(\)/);
  assert.match(html, /menuPriceHistory:loadMenuPriceHistory\(\)/);
  assert.match(html, /nest-chill-backup-/);
});

test('JSON restore accepts legacy order arrays and restores versioned menu backups safely', () => {
  assert.match(html, /var payload=JSON\.parse\(String\(reader\.result\|\|''\)\),bundle=!Array\.isArray\(payload\)/);
  assert.match(html, /var data=bundle\?payload\.orders:payload/);
  assert.match(html, /payload\.format==='nest-chill-backup'&&payload\.version===2/);
  assert.match(html, /payload\.menuPriceHistory/);
  assert.match(html, /nest-chill-truoc-khi-khoi-phuc-/);
  assert.match(html, /lines=old;renderMenuAdmin\(\);renderForm\(\);render\(\)/);
});

test('menu clone action uses the requested Lucide Copy outline SVG', () => {
  assert.match(html, /data-menu-clone=[\\s\\S]*?<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"/);
  assert.match(html, /<rect width="14" height="14" x="8" y="8" rx="2" ry="2"\/><path d="M4 16c-1\.1 0-2-\.9-2-2V4c0-1\.1 \.9-2 2-2h10c1\.1 0 2 \.9 2 2"\/>/);
});

test('menu price changes are recorded and visible in the menu list', () => {
  assert.match(html, /MENU_PRICE_HISTORY_KEY='foodapp_menu_price_history_v1'/);
  assert.match(html, /function recordMenuPriceChanges\(name,oldPrices,newPrices\)/);
  assert.match(html, /recordMenuPriceChanges\(editingMenuName,MENU\[index\]\.p\|\|\{\},prices\)/);
  assert.match(html, /var sizes=Array\.from\(new Set\(Object\.keys\(oldPrices\|\|\{\}\)\.concat\(Object\.keys\(newPrices\|\|\{\}\)\)\)\)/);
  assert.match(html, /menu-price-history/);
  assert.match(html, /Lịch sử giá/);
});

test('menu supports out-of-stock toggles and safe item cloning', () => {
  assert.match(html, /data-menu-toggle=/);
  assert.match(html, /data-menu-clone=/);
  assert.match(html, /\.menu-admin-row \.menu-availability\.is-unavailable/);
  assert.match(html, /@media\(max-width:620px\)\{\.menu-admin-row/);
  assert.match(html, /function\(m\)\{return m\.g===f\.group&&\(m\.available!==false\|\|m\.n===f\.item\)\}/);
  assert.match(html, /function\(m\)\{return m\.available!==false\}/);
  assert.match(html, /available:MENU\[index\]\.available!==false/);
  assert.match(html, /var copy=\{g:source\.g,n:name,label:source\.label\|\|''/);
});


test('order list supports direct quantity editing with bounded validation', () => {
  assert.match(html, /class="quick-qty" type="number" min="1" max="50"/);
  assert.match(html, /data-quick-qty=/);
  assert.match(html, /if\(!Number\.isInteger\(qty\)\|\|qty<1\|\|qty>50\)/);
  assert.match(html, /saveLine\(Object\.assign\(\{\},line,\{qty:qty\}\)\)/);
});

test('order duplication creates a separate order and chunks Firestore writes safely', () => {
  assert.match(html, /data-duplicate-order=/);
  assert.match(html, /function duplicateOrder\(g\)/);
  assert.match(html, /orderId:orderId,createdAt:stamp\+index,status:'Mới',statusLocked:false/);
  assert.match(html, /for\(var start=0;start<copies\.length;start\+=400\)/);
  assert.match(html, /rollbackPersistedCopies/);
  assert.match(html, /Từ đơn '\+g\.code/);
});


test('print history panel stays compact while collapsed and expands with readable spacing', () => {
  assert.match(html, /<details class="card print-history-card"/);
  assert.match(html, /\.print-history-card\{padding:2px 12px/);
  assert.match(html, /\.print-history-card>summary\{padding:4px 0!important/);
  assert.match(html, /\.print-history-card\[open\]\{padding:10px 12px/);
  assert.match(html, /id="printHistory"/);
  assert.match(html, /id="btnExportPrintHistory"/);
});

test('duplicate order action uses the Lucide Copy Plus icon with accessible labeling', () => {
  assert.match(html, /data-duplicate-order="1"/);
  assert.match(html, /aria-label="Nhân bản đơn /);
  assert.match(html, /title="Nhân bản đơn"/);
  assert.match(html, /class="lucide lucide-copy-plus preview-icon"/);
  assert.match(html, /<line x1="15" x2="15" y1="12" y2="18"\/>/);
  assert.match(html, /<line x1="12" x2="18" y1="15" y2="15"\/>/);
  assert.match(html, /function duplicateOrder\(g\)/);
});

test('order entry cancel action is wired and protects saved orders behind confirmation', () => {
  assert.match(html, /id="btnCancelEntry"/);
  assert.match(html, /\$\('btnCancelEntry'\)\.onclick=function\(\)/);
  assert.match(html, /if\(savingOrder\)return/);
  assert.match(html, /openConfirmDialog\('Hủy thao tác nhập món\?/);
  assert.match(html, /Các đơn đã lưu sẽ không bị ảnh hưởng/);
  assert.match(html, /'Hủy thao tác',newOrder\)/);
});


test('dashboard omits the completion-rate KPI while retaining other summary cards', () => {
  assert.doesNotMatch(html, /\['completion','Tỷ lệ hoàn thành'/);
  assert.match(html, /\['orders','Tổng đơn'/);
  assert.match(html, /\['done','Đơn thành công'/);
  assert.match(html, /\['cancel','Đơn hủy'/);
  assert.match(html, /\['cups','Số ly'/);
  assert.match(html, /\['money','Doanh thu'/);
});


test('image-import editor compares AI-recognized quantity with the document total and updates live', () => {
  assert.match(html, /id="oeQuantityCheck"[^>]*role="status"/);
  assert.match(html, /totalQuantity:Number\(order\.totalQuantity\)\|\|0/);
  assert.match(html, /function updateOrderQuantityCheck\(\)/);
  assert.match(html, /Tổng số lượng trên tài liệu:/);
  assert.match(html, /Không khớp — cần kiểm tra dòng món trước khi lưu/);
  assert.match(html, /oeSyncRow\(e\.target,false\);updateOrderQuantityCheck\(\)/);
});

test('image-import editor blocks duplicate lines for the same app, code and date', () => {
  assert.match(html, /function importSignature\(row\)/);
  assert.match(html, /existingOrder=lines\.filter\(function\(l\)/);
  assert.match(html, /Phát hiện '\+duplicates\.length\+' dòng trùng/);
  assert.match(html, /Đơn này đã được nhập trước đó/);
});

test('advanced order filters include status and time range in the collapsible panel', () => {
  assert.match(html, /id="filterStatus"/);
  assert.match(html, /id="filterTimeFrom"/);
  assert.match(html, /id="filterTimeTo"/);
  assert.match(html, /view\.filterStatus&&g\.status!==view\.filterStatus/);
  assert.match(html, /view\.timeFrom&&String\(g\.time\|\|''\)<view\.timeFrom/);
});

test('operation and print histories sync to Firestore with local fallback', () => {
  assert.match(html, /function initLogSync\(db\)/);
  assert.match(html, /\[\[AUDIT_KEY,'audit_history'\],\[PRINT_KEY,'print_history'\]\]/);
  assert.match(html, /collection\.onSnapshot\(/);
  assert.match(html, /logSyncState==='cloud'/);
  assert.match(html, /Lưu cục bộ trên thiết bị này/);
});

test('print center supports unprinted-order queue selection and print-history filters', () => {
  assert.match(html, /id="btnSelectUnprinted"/);
  assert.match(html, /function renderPrintQueue\(gs\)/);
  assert.match(html, /id="printHistorySearch"/);
  assert.match(html, /id="printHistoryApp"/);
  assert.match(html, /id="printHistoryFrom"/);
  assert.match(html, /id="printHistoryTo"/);
  assert.match(html, /function filteredPrintHistory\(\)/);
  assert.match(html, /btnExportFilteredPrintHistory/);
  assert.match(html, /trình duyệt không xác nhận máy in vật lý/);
});

test('shared component foundation provides consistent dimensions and keyboard focus visibility', () => {
  assert.match(html, /--component-control-radius:12px/);
  assert.match(html, /--component-card-radius:18px/);
  assert.match(html, /--component-control-height:42px/);
  assert.match(html, /summary:focus-visible/);
});


test('order workflow uses solid surfaces and a readable image-loading state', () => {
  assert.match(html, /#page-orders\{\s*--orders-panel-bg:#fffdf9/);
  assert.match(html, /#page-orders \.card,[\s\S]*?#orderEditorDialog\s*\{[\s\S]*?backdrop-filter:none!important/);
  assert.match(html, /#btnImportImage\[aria-busy="true"\][\s\S]*?white-space:nowrap/);
  assert.match(html, /#btnImportImage\[aria-busy="true"\]::before/);
  assert.match(html, /oldContent=button\.innerHTML,oldAriaLabel=button\.getAttribute\('aria-label'\)/);
  assert.match(html, /button\.innerHTML=oldContent/);
  assert.match(html, /button\.setAttribute\('aria-label','Đang đọc ảnh, vui lòng chờ'\)/);
});


test('order editor footer actions have visible spacing on desktop and mobile', () => {
  assert.match(html, /\.order-editor-footer \.dlg-actions\{display:flex;align-items:center;gap:10px\}/);
  assert.match(html, /grid-template-columns:minmax\(76px,\.75fr\) minmax\(0,1\.35fr\);gap:10px/);
});


test('order image import displays a branded percentage progress bar', () => {
  assert.match(html, /id="orderImageProgress"/);
  assert.match(html, /id="orderImageProgressBar"[^>]*role="progressbar"/);
  assert.match(html, /\.order-image-progress-fill[\s\S]*?background:var\(--accent\)/);
  assert.match(html, /function updateOrderImageProgress\(percent,label,detail\)/);
  assert.match(html, /function parseOrderImagesRequest\(images,onUpload,onAnalyzing\)/);
  assert.match(html, /xhr\.upload\.onprogress/);
  assert.match(html, /AI đang phân tích ảnh…/);
  assert.match(html, /Tiến trình ước tính/);
  assert.match(html, /bar\.setAttribute\('aria-valuenow'/);
});


test('only the order editor dialog is opaque; the orders page remains unchanged', () => {
  assert.match(html, /#orderEditorDialog\\{[\\s\\S]*?--order-editor-bg:#fffdf9/);
  assert.match(html, /#orderEditorDialog\\[open\\][\\s\\S]*?background-color:var\\(--order-editor-bg\\)!important/);
  assert.match(html, /#orderEditorDialog \\.order-editor-shell,[\\s\\S]*?\\.order-editor-content,[\\s\\S]*?\\.order-editor-footer\\{[\\s\\S]*?backdrop-filter:none!important/);
  assert.match(html, /#orderEditorDialog \\.order-editor-row\\{[\\s\\S]*?background-color:var\\(--order-editor-row-bg\\)!important/);
  assert.doesNotMatch(html, /#orderEditorDialog::backdrop/);
  assert.doesNotMatch(html, /#page-orders \\.card/);
});;


test('order editor duplicate-item button uses the Lucide Copy icon', () => {
  assert.match(html, /data-row-duplicate="\+i\+"[\s\S]*?class="lucide lucide-copy preview-icon"/);
  assert.match(html, /<rect width="14" height="14" x="8" y="8" rx="2" ry="2"\/>[\s\S]*?<path d="M4 16c-1\.1 0-2-.9-2-2V4c0-1\.1.9-2 2-2h10c1\.1 0 2 .9 2 2"\/>/);
});
