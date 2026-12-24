// version.test.mjs v1.0 - every deploy gets a new number
import test from 'node:test'; import assert from 'node:assert/strict'; import { liveNumber, nextNumber } from '../tools/version.mjs';

test('reads the number off the live page', () => { assert.equal(liveNumber('<div id="brand">AXLE ONE <span>v1.9.12</span></div>'), '1.9.12'); assert.equal(liveNumber('<div id="brand">MegaMan Galaxy <span>v1.9.12</span></div>'), '1.9.12'); assert.equal(liveNumber('<div id="brand">Mega Man Galaxy <span>v1.9.12</span></div>'), '1.9.12'); assert.equal(liveNumber('<h1>502 Bad Gateway</h1>'), undefined); });
test('one past the live number when nobody raised it', () => { assert.equal(nextNumber('1.9.0', '1.9.0'), '1.9.1'); assert.equal(nextNumber('1.9.0', '1.9.9'), '1.9.10'); });
test('a folder that is behind never goes backwards', () => assert.equal(nextNumber('1.9.2', '1.10.4'), '1.10.5'));
test('a number raised by hand is kept', () => { assert.equal(nextNumber('1.10.0', '1.9.7'), '1.10.0'); assert.equal(nextNumber('2.0.0', '1.99.99'), '2.0.0'); });
test('a live page with no number still moves on', () => assert.equal(nextNumber('1.9.0'), '1.9.1'));
