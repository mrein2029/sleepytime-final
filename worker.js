// Serves the site, plus one helper route:
//   /api/canvas?url=<your Canvas calendar feed link>
// Browsers can't read Canvas feeds from another website directly, so this
// fetches the feed on the server and hands it back to the page.
// It only fetches Canvas calendar feeds (…instructure.com/feeds/calendars/….ics),
// so it can't be used to load any other site.

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/canvas') {
      return canvasFeed(url.searchParams.get('url'));
    }

    // The presentation used to live at /presentation; it is now the front page.
    if (url.pathname === '/presentation' || url.pathname === '/presentation.html') {
      return Response.redirect(new URL('/', url), 301);
    }

    return env.ASSETS.fetch(request);
  }
};

async function canvasFeed(raw) {
  let feed;
  try {
    feed = new URL(raw || '');
  } catch {
    return text('That doesn\'t look like a link. Paste the full Calendar Feed URL from Canvas.', 400);
  }

  // Older Canvas links start with webcal://; treat them as https.
  if (feed.protocol === 'webcal:') feed = new URL('https:' + feed.href.slice('webcal:'.length));

  const allowed =
    feed.protocol === 'https:' &&
    (feed.hostname === 'instructure.com' || feed.hostname.endsWith('.instructure.com')) &&
    feed.pathname.startsWith('/feeds/calendars/') &&
    feed.pathname.endsWith('.ics');

  if (!allowed) {
    return text('Only Canvas calendar feed links (ending in .ics on instructure.com) are supported.', 400);
  }

  let res;
  try {
    res = await fetch(feed.href, { headers: { Accept: 'text/calendar' }, redirect: 'follow' });
  } catch {
    return text('Couldn\'t reach Canvas. Try again in a minute.', 502);
  }

  if (!res.ok) {
    return text(`Canvas answered with an error (${res.status}). Check that the feed link is correct.`, 502);
  }

  const body = await res.text();
  if (!body.includes('BEGIN:VCALENDAR')) {
    return text('Canvas didn\'t send a calendar. Check that the feed link is correct.', 502);
  }

  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Cache-Control': 'private, max-age=300'
    }
  });
}

function text(message, status) {
  return new Response(message, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
