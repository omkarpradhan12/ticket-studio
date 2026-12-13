import assert from "node:assert/strict";
import {
  VINYL_COLORS,
  buildMirrorQueries,
  buildYouTubeLinks,
  buildYouTubeMirrorSearchUrl,
  buildYouTubePlaylistUrl,
  computeVinylGrooveProgress,
  computeVinylTrackBands,
  extractSavedBoardCards,
  extractStoredBandNames,
  filterSelectedBands,
  filterVinylRecords,
  formatPlaybackTime,
  getActiveVinylTrack,
  getAdjacentRecord,
  groupVinylRecords,
  normalizeVinylRecord,
  parseItunesSongs,
  parseYouTubePlaylistId,
  parseYouTubeVideoId,
  pickMirrorCandidate,
  shuffleArrayCopy
} from "../js/spincrate-utils.mjs";

// Vinyl palette has 16 curated wax colors
assert.equal(Object.keys(VINYL_COLORS).length, 16);
assert.equal(VINYL_COLORS.violet.label, "Ultraviolet Clear");
assert.equal(VINYL_COLORS.emerald.label, "Forest Emerald");

// URL parsing across YouTube Music, standard YouTube, youtu.be, shorts, raw IDs, and invalid URLs
assert.equal(parseYouTubeVideoId("https://music.youtube.com/watch?v=dQw4w9WgXcQ&si=abc123"), "dQw4w9WgXcQ");
assert.equal(parseYouTubeVideoId("https://www.youtube.com/watch?v=5qap5aO4i9A&list=RD123"), "5qap5aO4i9A");
assert.equal(parseYouTubeVideoId("https://youtu.be/jfKfPfyJRdk?t=42"), "jfKfPfyJRdk");
assert.equal(parseYouTubeVideoId("https://www.youtube.com/shorts/aqz-KE-bpKQ"), "aqz-KE-bpKQ");
assert.equal(parseYouTubeVideoId("music.youtube.com/watch?v=kXYiU_JCYtU"), "kXYiU_JCYtU");
assert.equal(parseYouTubeVideoId("3JWTaaS7LdU"), "3JWTaaS7LdU");
assert.equal(parseYouTubeVideoId("https://example.com/not-youtube"), "");
assert.equal(parseYouTubeVideoId(""), "");

// Thumbnail & link builders
const links = buildYouTubeLinks("jfKfPfyJRdk");
assert.equal(links.musicUrl, "https://music.youtube.com/watch?v=jfKfPfyJRdk");
assert.equal(links.thumbUrl, "https://i.ytimg.com/vi/jfKfPfyJRdk/hqdefault.jpg");

// Record normalization & fallback cover / wax / genre validation
const rec = normalizeVinylRecord({
  url: "https://music.youtube.com/watch?v=5qap5aO4i9A",
  title: "Lofi Beats",
  artist: "ChilledCow",
  genre: "Lofi",
  vinylColor: "ruby"
}, 2);
assert.equal(rec.videoId, "5qap5aO4i9A");
assert.equal(rec.coverUrl, "https://i.ytimg.com/vi/5qap5aO4i9A/hqdefault.jpg");
assert.equal(rec.genre, "Lofi");
assert.equal(rec.vinylColor, "ruby");
assert.equal(rec.pressingCode, "PR-03");
assert.equal(rec.revealed, false);

const badColor = normalizeVinylRecord({ url: "https://youtu.be/dQw4w9WgXcQ", vinylColor: "neon-fake" }, 0);
assert.equal(badColor.vinylColor, "obsidian");
assert.equal(badColor.genre, "Mixed");
assert.ok(VINYL_COLORS[badColor.vinylColor]);

// Time formatting & pure copy shuffle
assert.equal(formatPlaybackTime(0), "0:00");
assert.equal(formatPlaybackTime(195), "3:15");
const orig = [1, 2, 3, 4];
const shuffled = shuffleArrayCopy(orig, () => 0);
assert.deepEqual(orig, [1, 2, 3, 4]);
assert.deepEqual(shuffled, [2, 3, 4, 1]);

// Blind-safe search filter & status filter (all / sealed / unsealed)
const sampleRecords = [
  normalizeVinylRecord({ url: "https://youtu.be/jfKfPfyJRdk", title: "Secret Song", artist: "Three Days Grace", genre: "Rock", vinylColor: "ruby", pressingCode: "TDG-01", revealed: false }, 0),
  normalizeVinylRecord({ url: "https://youtu.be/5qap5aO4i9A", title: "Night Drive", artist: "Skillet", genre: "Rock", vinylColor: "cobalt", pressingCode: "SK-02", revealed: true }, 1),
  normalizeVinylRecord({ url: "https://youtu.be/dQw4w9WgXcQ", title: "Pop Cut", artist: "Rick Astley", genre: "Pop", vinylColor: "gold", pressingCode: "RA-87", revealed: true }, 2)
];
assert.equal(filterVinylRecords(sampleRecords, "Three Days", { includeHidden: false }).length, 0);
assert.equal(filterVinylRecords(sampleRecords, "Three Days", { includeHidden: true }).length, 1);
assert.equal(filterVinylRecords(sampleRecords, "ruby", { includeHidden: false }).length, 1);
assert.equal(filterVinylRecords(sampleRecords, "Skillet", { includeHidden: false }).length, 1);
assert.equal(filterVinylRecords(sampleRecords, "", { statusFilter: "sealed" }).length, 1);
assert.equal(filterVinylRecords(sampleRecords, "", { statusFilter: "unsealed" }).length, 2);

// Grouping unsealed records by artist or genre keeps sealed records blind-grouped
const byGenre = groupVinylRecords(sampleRecords, "genre");
assert.deepEqual(byGenre.map(g => [g.label, g.items.length]), [
  ["Pop", 1],
  ["Rock", 1],
  ["Sealed Mystery Sleeves", 1]
]);
const unsealedOnlyByArtist = groupVinylRecords(
  filterVinylRecords(sampleRecords, "", { statusFilter: "unsealed" }),
  "artist"
);
assert.deepEqual(unsealedOnlyByArtist.map(g => g.label), ["Rick Astley", "Skillet"]);

// Extract stored bands while skipping blank, generic, and visiting-card entries
const bands = extractStoredBandNames(
  {
    count: 3,
    cards: [
      { title: "Three Days Grace" },
      { kind: "visiting", title: "Maya Linwood" },
      { title: "Linkin Park" },
      { title: "Ignored Beyond Count" }
    ]
  },
  [{ data: { count: 2, cards: [{ title: "Skillet" }, { title: "Three Days Grace" }] } }],
  ["Breaking Benjamin", "Untitled"]
);
assert.deepEqual(bands, ["Three Days Grace", "Linkin Park", "Skillet", "Breaking Benjamin"]);

const boardCards = extractSavedBoardCards(
  {
    count: 3,
    cards: [
      { title: "Three Days Grace", sub: "ALT-ROCK", code: "TD-01", year: "2006", hue: 14 },
      { kind: "visiting", title: "Maya Linwood" },
      { title: "Linkin Park", sub: "ROCK", hue: 215 },
      { title: "Ignored Beyond Count" }
    ]
  },
  [{ data: { count: 2, cards: [{ title: "Skillet", code: "SK-05" }, { title: "Three Days Grace" }] } }],
  6
);
assert.equal(boardCards.length, 3);
assert.equal(boardCards[0].title, "Three Days Grace");
assert.equal(boardCards[0].sub, "ALT-ROCK · TD-01");
assert.equal(boardCards[0].hue, 14);
assert.equal(boardCards[2].title, "Skillet");
assert.equal(boardCards[2].sub, "SK-05");

// iTunes track parsing (genre + art, no 30s preview needed)
const songs = parseItunesSongs({
  results: [
    { wrapperType: "track", kind: "song", trackName: "Animal I Have Become", artistName: "Three Days Grace", collectionName: "One-X", primaryGenreName: "Alternative", artworkUrl100: "https://is1-ssl.mzstatic.com/image/thumb/x/100x100bb.jpg" },
    { wrapperType: "track", kind: "song", trackName: "Animal Karaoke", artistName: "Karaoke Band", collectionName: "Tribute to Rock" }
  ]
}, "Three Days Grace");
assert.equal(songs.length, 1);
assert.equal(songs[0].genre, "Alternative");
assert.equal(songs[0].coverUrl, "https://is1-ssl.mzstatic.com/image/thumb/x/600x600bb.jpg");
assert.ok(buildYouTubeMirrorSearchUrl("Three Days Grace", "Riot").includes("Three%20Days%20Grace%20Riot%20lyrics"));
assert.deepEqual(buildMirrorQueries("Three Days Grace", "Riot"), [
  "Three Days Grace Riot lyrics",
  "Three Days Grace Riot full song",
  "Three Days Grace Riot audio",
  "Three Days Grace Riot live"
]);

// Mirror candidate selection & artist deselection filter
const mirror = pickMirrorCandidate(
  [{ videoId: "aaaaaaaaaaa" }, { videoId: "bbbbbbbbbbb" }],
  ["aaaaaaaaaaa"]
);
assert.equal(mirror.videoId, "bbbbbbbbbbb");
assert.deepEqual(filterSelectedBands(["Three Days Grace", "Linkin Park", "Skillet"], ["linkin park"]), ["Three Days Grace", "Skillet"]);

// Circular queue stepping (Prev / Next)
assert.equal(getAdjacentRecord(sampleRecords, sampleRecords[0].id, 1).id, sampleRecords[1].id);
assert.equal(getAdjacentRecord(sampleRecords, sampleRecords[0].id, -1).id, sampleRecords[2].id);
assert.equal(getAdjacentRecord(sampleRecords, sampleRecords[2].id, 1).id, sampleRecords[0].id);
assert.equal(getAdjacentRecord([], "missing", 1), null);

// Album / playlist URL parsing & multi-track Album LP modeling
const ytmAlbumUrl = "https://music.youtube.com/playlist?list=OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw&si=1p9BjXNF9b29Ls0_&drli=1";
assert.equal(parseYouTubePlaylistId(ytmAlbumUrl), "OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw");
assert.equal(parseYouTubePlaylistId("dQw4w9WgXcQ"), "");
assert.equal(
  buildYouTubePlaylistUrl("OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw"),
  "https://music.youtube.com/playlist?list=OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw"
);

const albumLp = normalizeVinylRecord({
  url: ytmAlbumUrl,
  title: "Saint Asonia",
  artist: "Saint Asonia",
  vinylColor: "crimson",
  currentTrackIndex: 99,
  tracks: [
    { videoId: "4C4PRHkA2zo", title: "Better Place", duration: 200 },
    { videoId: "WduseOsK6lA", title: "Blow Me Wide Open", duration: 200 },
    { videoId: "badid", title: "Should Be Filtered" }
  ]
}, 0);
assert.equal(albumLp.playlistId, "OLAK5uy_lraLChzzuPSOpqkgOtCFp3zAi-lGJm0vw");
assert.equal(albumLp.tracks.length, 2);
assert.equal(albumLp.currentTrackIndex, 1);
assert.equal(albumLp.videoId, "WduseOsK6lA");
const activeAlbumTrack = getActiveVinylTrack(albumLp);
assert.equal(activeAlbumTrack.isAlbum, true);
assert.equal(activeAlbumTrack.track.videoId, "WduseOsK6lA");

// Groove band weights & needle progression
const trackBands = computeVinylTrackBands(albumLp);
assert.equal(trackBands.length, 2);
assert.equal(trackBands[0].start, 0);
assert.ok(Math.abs(trackBands[0].end - 0.5) < 1e-6);
assert.ok(Math.abs(computeVinylGrooveProgress(albumLp, 0, 100, 200) - 0.25) < 1e-6);
assert.ok(Math.abs(computeVinylGrooveProgress(albumLp, 1, 100, 200) - 0.75) < 1e-6);

// Search matches inner album track titles cleanly when unsealed
albumLp.revealed = true;
assert.equal(filterVinylRecords([albumLp], "Blow Me Wide").length, 1);

console.log("spincrate-utils tests passed.");
