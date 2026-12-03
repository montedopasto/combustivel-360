import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareInvoice} from '../frontend/invoice-data.js';
const row=(date='2026-11-03',plate='BB-59-PL')=>({dates:[date,date,date],plates:[plate,plate,plate],secondaryPlate:plate,page:2,document:'GR1'});
test('automatic invoice separates unreadable dates and plates without inventing fields',()=>{const r=prepareInvoice([row(),{...row(),plates:['B59','BB59','59']},{...row(),dates:[]},{...row(),dates:['2006-11-26','2006-11-26']}],[{plate:'BB-59-PL'}]);assert.equal(r.lines.length,1);assert.equal(r.unknown.length,3);assert.equal(r.start,'2026-11-01');assert.equal(r.end,'2026-11-30');});
test('two known conflicting plates remain unverified; unknown complete plate requires agreement',()=>{let r=prepareInvoice([{...row(),plates:['BB59PL','BB59PL','AA00AA','AA00AA']}],[{plate:'BB59PL'},{plate:'AA00AA'}]);assert.equal(r.lines.length,0);assert.equal(r.unknown.length,1);r=prepareInvoice([row('2026-11-03','AA00AA')]);assert.equal(r.lines[0].plate,'AA-00-AA');});
test('repeated invoice occurrences are preserved and no dates means no comparison',()=>{assert.equal(prepareInvoice([row(),row()]).lines.length,2);const r=prepareInvoice([{plates:['BB59PL'],dates:[]}]);assert.equal(r.lines.length,0);assert.equal(r.start,'');assert.equal(r.unknown.length,1);});

test('a new plate without independent OCR agreement remains unverified',()=>{const r=prepareInvoice([{...row(),secondaryPlate:'AA00AA'}]);assert.equal(r.lines.length,0);assert.equal(r.unknown.length,1);});
