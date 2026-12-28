// Mekanın adını, adresini ve fotoğrafını gösterir; bilgi alınamazsa genel metin kalır.
const sources = [
  'https://szqukxisocyabzcltzzn.supabase.co/functions/v1/venue-share',
  'https://fpmvwiqdldvzlqtsefcq.supabase.co/functions/v1/venue-share',
];

async function findVenue(id) {
  for (const source of sources) {
    try {
      const res = await fetch(`${source}?id=${encodeURIComponent(id)}`, { signal: AbortSignal.timeout(8000) });
      if (res.ok) return await res.json();
    } catch {
      // sıradaki kaynağı dene
    }
  }
  return null;
}

if (target.pattern.test(value)) {
  findVenue(value).then((venue) => {
    if (!venue) return;
    document.title = `${venue.name} · MeetSpot`;
    document.getElementById('name').textContent = venue.name;
    if (venue.address) {
      const address = document.getElementById('address');
      address.textContent = venue.address;
      address.hidden = false;
    }
    if (venue.photo_url?.startsWith('https://')) {
      const photo = document.getElementById('photo');
      photo.onload = () => { photo.hidden = false; };
      photo.src = venue.photo_url;
    }
  });
}
