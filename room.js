// Oylamayı getirir ve oyu gönderir. Üretimde olmayan oda test ortamında aranır.
const HOSTS = [
  'https://szqukxisocyabzcltzzn.supabase.co/functions/v1',
  'https://fpmvwiqdldvzlqtsefcq.supabase.co/functions/v1',
];
const $ = (id) => document.getElementById(id);
const roomId = new URLSearchParams(location.search).get('id') ?? '';
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
let host = null;

function newKey() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// Her oylamanın anahtarı ayrıdır; biri öğrenilse de başka oylamada kullanılamaz.
function voterKey() {
  const name = `voter-${roomId}`;
  try {
    const saved = localStorage.getItem(name);
    if (saved && UUID.test(saved)) return saved;
    const key = newKey();
    localStorage.setItem(name, key);
    return key;
  } catch {
    return newKey();
  }
}
const voter = voterKey();

function show(id) {
  for (const part of ['room', 'loading', 'missing', 'failed']) $(part).hidden = part !== id;
}

function dateText(iso, options) {
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric', month: 'long', weekday: 'long', timeZone: 'Europe/Istanbul', ...options,
  }).format(new Date(iso));
}

// Kişi sayısı dolduysa yalnız daha önce oy vermiş kişi oyunu değiştirebilir.
function isFull(room) {
  return room.voter_count >= room.voter_limit && !room.venues.some((venue) => venue.is_mine);
}

function statusText(room) {
  if (!room.is_open) return room.voter_count ? `Oylama kapandı. ${room.voter_count} kişi oy verdi.` : 'Oylama kapandı.';
  const until = room.meet_at ? 'buluşma saatine' : `${dateText(room.expires_at)} gününe`;
  const limited = room.voter_limit < 50;
  if (isFull(room)) return `${room.voter_limit} kişinin hepsi oy verdi, bu oylama doldu.`;
  const voted = room.voter_count ? `${limited ? `${room.voter_limit} kişiden ` : ''}${room.voter_count} kişi oy verdi. ` : '';
  return `${voted}Sana uyanları işaretle, birden fazla seçebilirsin. Oylama ${until} kadar açık.`;
}

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function render(room) {
  const open = room.is_open && !isFull(room);
  $('status').textContent = statusText(room);
  $('when').hidden = !room.meet_at;
  if (room.meet_at) $('when').textContent = `Buluşma: ${dateText(room.meet_at, { hour: '2-digit', minute: '2-digit' })}`;
  $('votes').replaceChildren(...room.venues.map((venue) => {
    const label = el('label', '', 'choice');
    let photo = el('div', '', 'blank');
    if (/^https:\/\//.test(venue.photo_url ?? '')) {
      photo = el('img');
      photo.src = venue.photo_url;
      photo.alt = '';
    }
    const info = el('div');
    info.append(el('b', venue.name));
    if (venue.price_level) info.append(el('span', '₺'.repeat(venue.price_level)));
    if (venue.address) info.append(el('span', venue.address));
    if (venue.vote_count) info.append(el('span', `${venue.vote_count} oy`, 'count'));
    const input = el('input');
    input.type = 'checkbox';
    input.name = 'venue';
    input.value = venue.venue_id;
    input.checked = venue.is_mine;
    input.disabled = !open;
    label.append(photo, info, input);
    return label;
  }));
  $('send').hidden = !open;
  $('about').hidden = !open;
  const mine = (room.voters ?? []).find((voter) => voter.is_mine);
  $('name').value = mine?.name ?? '';
  $('comment').value = mine?.comment ?? '';
  $('notes').hidden = !room.voters?.length;
  $('notelist').replaceChildren(...(room.voters ?? []).map((voter) => {
    const item = el('li');
    item.append(el('b', `${voter.name ?? 'İsimsiz'}${voter.is_mine ? ' (sen)' : ''}`));
    if (voter.comment) item.append(el('span', voter.comment));
    return item;
  }));
  if (room.venues.some((venue) => venue.is_mine)) $('send').textContent = 'Oyumu değiştir';
  $('votes').dataset.voted = mine || room.venues.some((venue) => venue.is_mine) ? '1' : '';
  $('app').href = `meetspot://room/${room.room_id}`;
  show('room');
}

function say(text) {
  $('result').textContent = text;
  $('result').hidden = false;
}

async function load() {
  if (!UUID.test(roomId)) return show('missing');
  let failed = false;
  for (const candidate of HOSTS) {
    try {
      const res = await fetch(`${candidate}/room-share?id=${roomId}`, { headers: { 'X-Voter-Key': voter } });
      if (res.ok) {
        host = candidate;
        return render(await res.json());
      }
      if (res.status !== 404) failed = true;
    } catch {
      failed = true;
    }
  }
  show(failed ? 'failed' : 'missing');
}

$('votes').addEventListener('submit', async (event) => {
  event.preventDefault();
  const venueIds = new FormData(event.target).getAll('venue');
  if (!venueIds.length && !$('votes').dataset.voted) return say('Önce en az bir mekan işaretle.');
  $('send').disabled = true;
  try {
    const res = await fetch(`${host}/room-share`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room_id: roomId, voter_key: voter, venue_ids: venueIds, name: $('name').value, comment: $('comment').value }),
    });
    if (res.ok) {
      render(await res.json());
      say(venueIds.length ? 'Oyun kaydedildi. Fikrin değişirse yeniden seçebilirsin.' : 'Oyun geri çekildi.');
    } else if (res.status === 410 || res.status === 409) {
      await load();
    } else {
      say('Oyun gönderilemedi. Yeniden dene.');
    }
  } catch {
    say('Oyun gönderilemedi. İnternet bağlantını kontrol edip yeniden dene.');
  } finally {
    $('send').disabled = false;
  }
});

load();
