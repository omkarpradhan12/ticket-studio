// Pure utilities for SpinCrate (YouTube Music / YouTube vinyl crate)

export const VINYL_COLORS = Object.freeze({
  obsidian: Object.freeze({ id: "obsidian", label: "Obsidian Black",    base: "#151517", mid: "#28282d", rim: "#09090b" }),
  ruby:     Object.freeze({ id: "ruby",     label: "Translucent Ruby",  base: "#7d1122", mid: "#ba233b", rim: "#420711" }),
  ember:    Object.freeze({ id: "ember",    label: "Sunset Ember",      base: "#c2410c", mid: "#f97316", rim: "#6b1f06" }),
  cobalt:   Object.freeze({ id: "cobalt",   label: "Cobalt Wax",        base: "#163b7a", mid: "#2d6cdf", rim: "#0b1d42" }),
  mint:     Object.freeze({ id: "mint",     label: "Seafoam Mint",      base: "#115e4b", mid: "#2dd4bf", rim: "#093026" }),
  gold:     Object.freeze({ id: "gold",     label: "Amber Gold",        base: "#8a5a0b", mid: "#eab308", rim: "#472c04" }),
  pearl:    Object.freeze({ id: "pearl",    label: "Ivory Pearl",       base: "#d6d0c4", mid: "#f5efe4", rim: "#968e80" }),
  splatter: Object.freeze({ id: "splatter", label: "Acid Splatter",     base: "#1e162e", mid: "#ff5a36", rim: "#0e0a17" }),
  violet:   Object.freeze({ id: "violet",   label: "Ultraviolet Clear", base: "#4c1d95", mid: "#a855f7", rim: "#240a4d" }),
  magenta:  Object.freeze({ id: "magenta",  label: "Neon Magenta",      base: "#831843", mid: "#ec4899", rim: "#420922" }),
  emerald:  Object.freeze({ id: "emerald",  label: "Forest Emerald",    base: "#064e3b", mid: "#10b981", rim: "#022c22" }),
  ice:      Object.freeze({ id: "ice",      label: "Glacier Ice",       base: "#155e75", mid: "#38bdf8", rim: "#082f49" }),
  rose:     Object.freeze({ id: "rose",     label: "Dusty Rose",        base: "#881337", mid: "#fda4af", rim: "#4c0519" }),
  copper:   Object.freeze({ id: "copper",   label: "Burnished Copper",  base: "#7c2d12", mid: "#fb923c", rim: "#3b1407" }),
  olive:    Object.freeze({ id: "olive",    label: "Moss Olive",        base: "#365314", mid: "#84cc16", rim: "#1a2e05" }),
  smoke:    Object.freeze({ id: "smoke",    label: "Smoked Tortoise",   base: "#44403c", mid: "#a8a29e", rim: "#1c1917" })
});

const YT_ID_RE = /^[A-Za-z0-9_-]{11}$/;
const YT_PLAYLIST_ID_RE = /^[A-Za-z0-9_-]{10,120}$/;

/** Extract a YouTube / YouTube Music playlist or album ID (`list=...`) from URL or raw ID. */
export function parseYouTubePlaylistId(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  if (!/[/:?#&]/.test(raw) && YT_PLAYLIST_ID_RE.test(raw) && !YT_ID_RE.test(raw)) {
    return raw;
  }

  let normalized = raw;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let url;
  try {
    url = new URL(normalized);
  } catch {
    return "";
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be" || host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    const listId = String(url.searchParams.get("list") || "").trim();
    if (YT_PLAYLIST_ID_RE.test(listId)) return listId;
  }
  return "";
}

export function buildYouTubePlaylistUrl(playlistId) {
  const pid = String(playlistId || "").trim();
  return YT_PLAYLIST_ID_RE.test(pid) ? `https://music.youtube.com/playlist?list=${encodeURIComponent(pid)}` : "";
}

/** Extract an 11-char YouTube video ID from music.youtube.com, youtube.com, youtu.be, or raw ID. */
export function parseYouTubeVideoId(input) {
  const raw = String(input || "").trim();
  if (!raw) return "";
  if (YT_ID_RE.test(raw)) return raw;

  let normalized = raw;
  if (!/^https?:\/\//i.test(normalized)) {
    normalized = `https://${normalized}`;
  }

  let url;
  try {
    url = new URL(normalized);
  } catch {
    return "";
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (host === "youtu.be") {
    const seg = url.pathname.split("/").filter(Boolean)[0] || "";
    return YT_ID_RE.test(seg) ? seg : "";
  }

  if (host.endsWith("youtube.com") || host.endsWith("youtube-nocookie.com")) {
    const v = url.searchParams.get("v") || "";
    if (YT_ID_RE.test(v)) return v;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["embed", "shorts", "live", "v"].includes(parts[0])) {
      return YT_ID_RE.test(parts[1]) ? parts[1] : "";
    }
  }
  return "";
}

/** Build standard YouTube watch URL, YouTube Music URL, and thumbnail URL for a video ID. */
export function buildYouTubeLinks(videoId) {
  if (!YT_ID_RE.test(String(videoId || ""))) {
    return { watchUrl: "", musicUrl: "", thumbUrl: "" };
  }
  return {
    watchUrl: `https://www.youtube.com/watch?v=${videoId}`,
    musicUrl: `https://music.youtube.com/watch?v=${videoId}`,
    thumbUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
  };
}

export function sanitizeCoverUrl(url, fallbackThumb = "") {
  const raw = String(url || "").trim();
  if (raw && (/^https?:\/\//i.test(raw) || /^data:image\//i.test(raw))) {
    return raw;
  }
  return fallbackThumb;
}

export function buildYouTubeMirrorSearchUrl(artist, title) {
  const q = [artist, title, "lyrics"].filter(Boolean).join(" ").trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q || "official audio")}`;
}

export function buildMirrorQueries(artist, title) {
  const base = [artist, title].filter(Boolean).join(" ").trim();
  if (!base) return ["lofi beats", "instrumental"];
  return [
    `${base} lyrics`,
    `${base} full song`,
    `${base} audio`,
    `${base} live`
  ];
}

export function normalizeVinylTrack(raw = {}, index = 0, fallbackArtist = "") {
  const rawUrl = String(raw.url || raw.musicUrl || raw.videoId || "").trim();
  const videoId = parseYouTubeVideoId(rawUrl || raw.id || "");
  const links = buildYouTubeLinks(videoId);
  const cleanArtist = String(raw.artist || fallbackArtist || "").replace(/\s*-\s*Topic$/i, "").trim() || "Unknown Artist";
  return {
    videoId,
    url: links.musicUrl || rawUrl,
    title: String(raw.title || "").trim() || `Track ${index + 1}`,
    artist: cleanArtist,
    duration: Math.max(0, Math.round(Number(raw.duration) || 0)),
    thumbUrl: sanitizeCoverUrl(raw.thumbUrl || raw.coverUrl, links.thumbUrl),
    trackNumber: Math.max(1, Math.round(Number(raw.trackNumber) || (index + 1))),
    embedStatus: ["ok", "blocked"].includes(raw.embedStatus) ? raw.embedStatus : "",
    blockedIds: Array.isArray(raw.blockedIds)
      ? [...new Set(raw.blockedIds.map(v => String(v || "").trim()).filter(v => YT_ID_RE.test(v)))]
      : []
  };
}

export function normalizeVinylRecord(raw = {}, index = 0) {
  const rawUrl = String(raw.url || raw.videoId || "").trim();
  const playlistId = parseYouTubePlaylistId(raw.playlistId || rawUrl);
  const rawTracks = Array.isArray(raw.tracks) ? raw.tracks : [];
  const baseArtist = String(raw.artist || "").trim();
  const tracks = rawTracks
    .map((tr, i) => normalizeVinylTrack(tr, i, baseArtist))
    .filter(tr => Boolean(tr.videoId));

  let trackIndex = tracks.length
    ? Math.max(0, Math.min(tracks.length - 1, Math.round(Number(raw.currentTrackIndex) || 0)))
    : 0;
  const activeTrack = tracks[trackIndex] || null;
  const videoId = parseYouTubeVideoId(rawUrl || raw.videoId || raw.id || "") || activeTrack?.videoId || "";
  const links = buildYouTubeLinks(videoId);
  const color = VINYL_COLORS[raw.vinylColor] ? raw.vinylColor : "obsidian";
  const pressingCode = String(raw.pressingCode || "").trim() || `PR-${String(index + 1).padStart(2, "0")}`;
  const embedStatus = ["ok", "blocked"].includes(raw.embedStatus) ? raw.embedStatus : "";
  const blockedIds = Array.isArray(raw.blockedIds)
    ? [...new Set(raw.blockedIds.map(v => String(v || "").trim()).filter(v => YT_ID_RE.test(v)))]
    : [];
  const playlistUrl = buildYouTubePlaylistUrl(playlistId);
  return {
    id: String(raw.id || "").trim() || `rec_${playlistId || videoId || "custom"}_${index + 1}`,
    videoId,
    playlistId,
    url: playlistUrl || rawUrl || links.musicUrl,
    title: String(raw.title || "").trim() || (tracks.length ? `Album LP ${pressingCode}` : (videoId ? `Mystery Cut ${pressingCode}` : "Untitled Track")),
    artist: baseArtist || activeTrack?.artist || "Unknown Artist",
    genre: String(raw.genre || "").trim() || (tracks.length ? "Album LP" : "Mixed"),
    coverUrl: sanitizeCoverUrl(raw.coverUrl, activeTrack?.thumbUrl || links.thumbUrl),
    vinylColor: color,
    pressingCode,
    embedStatus,
    blockedIds,
    tracks,
    currentTrackIndex: trackIndex,
    revealed: Boolean(raw.revealed),
    plays: Math.max(0, Math.round(Number(raw.plays) || 0))
  };
}

/** Return the active track entry (or synthesized single track) for any vinyl record. */
export function getActiveVinylTrack(rec) {
  if (!rec) return null;
  if (Array.isArray(rec.tracks) && rec.tracks.length > 0) {
    const idx = Math.max(0, Math.min(rec.tracks.length - 1, Math.round(Number(rec.currentTrackIndex) || 0)));
    const track = rec.tracks[idx];
    return { track, trackIndex: idx, trackCount: rec.tracks.length, isAlbum: rec.tracks.length > 1 };
  }
  const single = {
    videoId: rec.videoId || "",
    url: rec.url || buildYouTubeLinks(rec.videoId).musicUrl,
    title: rec.title || "Untitled Track",
    artist: rec.artist || "Unknown Artist",
    duration: Number(rec.duration) || 0,
    thumbUrl: rec.coverUrl || buildYouTubeLinks(rec.videoId).thumbUrl,
    trackNumber: 1,
    embedStatus: rec.embedStatus || "",
    blockedIds: Array.isArray(rec.blockedIds) ? rec.blockedIds : []
  };
  return { track: single, trackIndex: 0, trackCount: 1, isAlbum: false };
}

/** Compute normalized radial track bands `[0..1]` across a vinyl record surface. */
export function computeVinylTrackBands(rec) {
  const list = Array.isArray(rec?.tracks) && rec.tracks.length > 0
    ? rec.tracks
    : [{ title: rec?.title || "Track 1", duration: Number(rec?.duration) || 180 }];
  const weights = list.map(t => Math.max(45, Number(t?.duration) || 180));
  const total = weights.reduce((acc, w) => acc + w, 0) || 1;
  let cursor = 0;
  return list.map((t, index) => {
    const span = weights[index] / total;
    const start = cursor;
    cursor = index === list.length - 1 ? 1 : Math.min(1, start + span);
    return {
      index,
      title: String(t?.title || `Track ${index + 1}`),
      duration: Math.max(0, Number(t?.duration) || 0),
      start,
      end: cursor,
      fraction: cursor - start
    };
  });
}

/** Map active track index + playback time onto continuous groove progress `[0..1]`. */
export function computeVinylGrooveProgress(rec, trackIndex = 0, currentTime = 0, duration = 0) {
  const bands = computeVinylTrackBands(rec);
  if (!bands.length) return 0;
  const idx = Math.max(0, Math.min(bands.length - 1, Math.round(Number(trackIndex) || 0)));
  const band = bands[idx];
  const effectiveDur = Number(duration) > 0 ? Number(duration) : Number(band.duration);
  const withinTrack = effectiveDur > 0
    ? Math.max(0, Math.min(1, Number(currentTime || 0) / effectiveDur))
    : 0;
  return Math.max(0, Math.min(1, band.start + withinTrack * (band.end - band.start)));
}

export function pickMirrorCandidate(results, excludedIds = []) {
  const blocked = new Set((excludedIds || []).map(v => String(v || "").trim()).filter(Boolean));
  if (!Array.isArray(results)) return null;
  return results.find(cand => cand && YT_ID_RE.test(String(cand.videoId || "")) && !blocked.has(cand.videoId)) || null;
}

export function filterSelectedBands(allBands, deselectedBands = []) {
  const off = new Set((deselectedBands || []).map(b => String(b || "").trim().toLowerCase()).filter(Boolean));
  return (Array.isArray(allBands) ? allBands : []).filter(b => !off.has(String(b || "").trim().toLowerCase()));
}

export function filterVinylRecords(records, rawQuery, { includeHidden = false, statusFilter = "all" } = {}) {
  const tokens = String(rawQuery || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const list = Array.isArray(records) ? records : [];
  return list.filter(rec => {
    if (statusFilter === "sealed" && rec?.revealed) return false;
    if (statusFilter === "unsealed" && !rec?.revealed) return false;
    if (!tokens.length) return true;
    const colorLabel = VINYL_COLORS[rec?.vinylColor]?.label || "";
    const parts = [rec?.pressingCode, rec?.vinylColor, colorLabel];
    if (includeHidden || rec?.revealed) {
      parts.push(rec?.title, rec?.artist, rec?.genre);
      if (Array.isArray(rec?.tracks)) {
        rec.tracks.forEach(tr => parts.push(tr?.title));
      }
    }
    const hay = parts.filter(Boolean).join(" ").toLowerCase();
    return tokens.every(tok => hay.includes(tok));
  });
}

/**
 * Group visible records into labeled buckets.
 * Unsealed records group by `artist` or `genre` when requested;
 * sealed records stay isolated in a blind "Sealed Mystery Crate" group so no metadata leaks early.
 */
export function groupVinylRecords(records, groupBy = "none", { peekCovers = false } = {}) {
  const list = Array.isArray(records) ? records : [];
  if (groupBy !== "artist" && groupBy !== "genre") {
    return list.length ? [{ key: "all", label: "", isSealedGroup: false, items: list }] : [];
  }

  const sealed = [];
  const buckets = new Map();
  list.forEach(rec => {
    if (!rec.revealed && !peekCovers) {
      sealed.push(rec);
      return;
    }
    const rawVal = groupBy === "genre" ? (rec.genre || "Mixed") : (rec.artist || "Unknown Artist");
    const bucketKey = rawVal.toLowerCase();
    if (!buckets.has(bucketKey)) buckets.set(bucketKey, { key: bucketKey, label: rawVal, isSealedGroup: false, items: [] });
    buckets.get(bucketKey).items.push(rec);
  });

  const groups = Array.from(buckets.values()).sort((a, b) => a.label.localeCompare(b.label));
  if (sealed.length) {
    groups.push({ key: "__sealed__", label: "Sealed Mystery Sleeves", isSealedGroup: true, items: sealed });
  }
  return groups;
}

const GENERIC_TITLES = new Set(["untitled", "untitled card", "band", "artist", "band name", "unknown artist", ""]);

export function extractStoredBandNames(session, savedDocs = [], extraArtists = []) {
  const seen = new Set();
  const bands = [];
  const push = name => {
    const clean = String(name || "").trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (GENERIC_TITLES.has(key) || seen.has(key)) return;
    seen.add(key);
    bands.push(clean);
  };

  const pushFromCards = (cards, count) => {
    if (!Array.isArray(cards)) return;
    const limit = Number.isFinite(Number(count)) && Number(count) > 0 ? Math.min(cards.length, Number(count)) : cards.length;
    for (let i = 0; i < limit; i++) {
      const card = cards[i];
      if (!card || card.kind === "visiting") continue;
      push(card.title);
    }
  };

  pushFromCards(session?.cards, session?.count);
  if (Array.isArray(savedDocs)) {
    savedDocs.forEach(doc => pushFromCards(doc?.data?.cards || doc?.cards, doc?.data?.count || doc?.count));
  }
  if (Array.isArray(extraArtists)) {
    extraArtists.forEach(push);
  }
  return bands;
}

export function extractSavedBoardCards(session, savedDocs = [], maxCards = 6) {
  const seen = new Set();
  const cardsOut = [];
  const pushCards = (cards, count) => {
    if (!Array.isArray(cards)) return;
    const limit = Number.isFinite(Number(count)) && Number(count) > 0 ? Math.min(cards.length, Number(count)) : cards.length;
    for (let i = 0; i < limit; i++) {
      if (cardsOut.length >= maxCards) return;
      const card = cards[i];
      if (!card || card.kind === "visiting") continue;
      const title = String(card.title || "").trim();
      const key = title.toLowerCase();
      if (GENERIC_TITLES.has(key) || seen.has(key)) continue;
      seen.add(key);
      const subParts = [card.sub, card.code, card.year].map(v => String(v || "").trim()).filter(Boolean);
      cardsOut.push({
        title,
        sub: subParts.slice(0, 2).join(" · ") || "SAVED TICKET",
        hue: Number.isFinite(Number(card.hue)) ? Number(card.hue) : ((cardsOut.length * 58 + 14) % 360),
        code: String(card.code || "").trim()
      });
    }
  };

  pushCards(session?.cards, session?.count);
  if (Array.isArray(savedDocs)) {
    for (const doc of savedDocs) {
      if (cardsOut.length >= maxCards) break;
      pushCards(doc?.data?.cards || doc?.cards, doc?.data?.count || doc?.count);
    }
  }
  return cardsOut;
}

export function parseItunesSongs(json, targetArtist = "") {
  const list = Array.isArray(json?.results) ? json.results : [];
  const normTarget = String(targetArtist || "").trim().toLowerCase();
  const seenTitles = new Set();
  const mapped = [];
  for (const item of list) {
    if (!item || item.wrapperType !== "track" || item.kind !== "song" || !item.trackName) continue;
    const title = String(item.trackName).trim();
    const artist = String(item.artistName || targetArtist || "Unknown Artist").trim();
    const hay = `${title} ${artist} ${item.collectionName || ""}`;
    if (/\b(karaoke|tribute to|made famous by|ringtone|8-bit)\b/i.test(hay)) continue;
    if (normTarget && !artist.toLowerCase().includes(normTarget) && !normTarget.includes(artist.toLowerCase())) continue;
    const dedupeKey = `${artist.toLowerCase()}::${title.toLowerCase()}`;
    if (seenTitles.has(dedupeKey)) continue;
    seenTitles.add(dedupeKey);
    const rawArt = String(item.artworkUrl100 || item.artworkUrl60 || "").trim();
    const coverUrl = rawArt.replace(/\/(\d+x\d+bb)(?=\.[a-z0-9]+(?:\?|$))/i, "/600x600bb");
    mapped.push({
      title,
      artist,
      album: String(item.collectionName || "").trim(),
      genre: String(item.primaryGenreName || "Mixed").trim(),
      coverUrl: sanitizeCoverUrl(coverUrl, "")
    });
  }
  return mapped;
}

export function formatPlaybackTime(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function shuffleArrayCopy(items, rand = Math.random) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Return the previous or next record relative to `currentId` with wrap-around. */
export function getAdjacentRecord(records, currentId = "", dir = 1) {
  const list = Array.isArray(records) ? records.filter(Boolean) : [];
  if (!list.length) return null;
  const idx = list.findIndex(r => r.id === currentId);
  if (idx < 0) return dir < 0 ? list[list.length - 1] : list[0];
  const step = dir < 0 ? -1 : 1;
  return list[(idx + step + list.length) % list.length];
}
