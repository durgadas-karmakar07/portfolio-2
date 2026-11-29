// The hero photos: every place needs a real day photo; a real night photo is
// optional (night mode skips places without one). Every photo must be on disk,
// credited, and under a licence that allows reuse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
const json = html.match(/<script type="application\/json" id="places-data">([\s\S]*?)<\/script>/)?.[1];
const places = JSON.parse(json || '[]');

const LICENSE = /^(CC BY(-SA)? \d\.\d|CC0|Public domain)$/;
const SOURCE = /^https:\/\/(commons\.wikimedia\.org\/wiki\/File:|www\.flickr\.com\/photos\/)/;
const photos = (place) => ['day', 'night'].filter((time) => place[time]).map((time) => [time, place[time]]);

test('the photo data block exists and lists places', () => {
  assert.ok(json, 'missing <script type="application/json" id="places-data">');
  assert.ok(places.length >= 20, `only ${places.length} places`);
});

test('every place has a unique id and name, a region and a short slogan', () => {
  const ids = new Set();
  const names = new Set();
  for (const place of places) {
    for (const key of ['id', 'name', 'region', 'slogan']) {
      assert.equal(typeof place[key], 'string', `${place.id || '?'} is missing ${key}`);
      assert.ok(place[key].trim().length > 1, `${place.id} has an empty ${key}`);
    }
    assert.match(place.id, /^[a-z0-9-]+$/, `${place.id}: ids are lowercase words and dashes`);
    assert.ok(place.slogan.length <= 80, `${place.id}: keep the slogan short`);
    assert.ok(!ids.has(place.id), `${place.id} is listed twice`);
    assert.ok(!names.has(place.name), `${place.name} is listed twice`);
    ids.add(place.id);
    names.add(place.name);
  }
});

test('every place has a day photo, and enough places have a night photo', () => {
  for (const place of places) assert.ok(place.day, `${place.id} has no day photo`);
  const withNight = places.filter((place) => place.night);
  assert.ok(withNight.length >= 8, `night mode needs more places (only ${withNight.length})`);
  for (const place of withNight) {
    assert.notEqual(place.day.src, place.night.src, `${place.id}: day and night must be different photos`);
    assert.notEqual(place.day.source, place.night.source, `${place.id}: day and night must be different photos`);
  }
});

test('every photo is credited, freely licensed and linked to its original', () => {
  for (const place of places) {
    for (const [time, photo] of photos(place)) {
      assert.match(photo.src, new RegExp(`^assets/places/${place.id}-${time}$`), `${place.id} ${time}: bad src`);
      assert.ok(photo.credit && photo.credit.trim().length > 1, `${place.id} ${time}: missing photographer credit`);
      assert.match(photo.license, LICENSE, `${place.id} ${time}: licence "${photo.license}" is not allowed`);
      assert.match(photo.source, SOURCE, `${place.id} ${time}: source must be the original file page`);
    }
  }
});

test('every photo exists in both sizes and is reasonably small', () => {
  for (const place of places) {
    for (const [, photo] of photos(place)) {
      for (const size of ['1080', '1920']) {
        const file = path.join(ROOT, 'public', `${photo.src}-${size}.webp`);
        assert.ok(existsSync(file), `missing ${path.relative(ROOT, file)}`);
        const kb = statSync(file).size / 1024;
        assert.ok(kb < 600, `${path.relative(ROOT, file)} is ${Math.round(kb)} KB`);
      }
    }
  }
});
